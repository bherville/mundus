package store

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"time"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/privacy"
)

// Storer is an alias for LocalStorer.
type Storer = LocalStorer

// LocalStorer defines the interface for local addon storage.
type LocalStorer interface {
	// ListInstalled returns all locally installed addons.
	ListInstalled() ([]domain.Addon, error)

	// Install extracts and registers a new addon.
	Install(metadata domain.AddonMetadata, archiveBytes []byte) error

	// Remove uninstalls an addon.
	Remove(id string) error

	// UpdateAddonMetadata saves the modified metadata to mundus.json
	UpdateAddonMetadata(addon domain.Addon) error

	// GetConfig returns the current app configuration.
	GetConfig() (Config, error)

	// SaveConfig persists the app configuration.
	SaveConfig(cfg Config) error
	// GetActiveContext returns the name of the active context.
	GetActiveContext() string

	// SetActiveContext changes the active context.
	SetActiveContext(name string) error
}

// LocalStore implements the LocalStorer interface for filesystem operations.
type LocalStore struct {
	basePath      string // Base directory for app data
	addonPath     string // Directory where addons are installed
	configPath    string // Path to config file
	activeContext string // Name of the active context
}

// NewLocalStore creates a new LocalStore instance.
// It initializes directories under the user's home directory.
func NewLocalStore() (*LocalStore, error) {
	configDir, err := os.UserConfigDir()
	if err != nil {
		return nil, fmt.Errorf("could not find user config directory: %w", err)
	}

	basePath := filepath.Join(configDir, "Mundus")
	configPath := filepath.Join(basePath, "config.json")

	// Create base directory if it doesn't exist
	if err := os.MkdirAll(basePath, 0755); err != nil {
		return nil, fmt.Errorf("failed to create base directory: %w", err)
	}

	store := &LocalStore{
		basePath:   basePath,
		configPath: configPath,
	}

	// Initialize config and detect addon path if needed
	cfg, err := store.GetConfig()
	if err != nil {
		return nil, err
	}

	if len(cfg.Contexts) == 0 {
		detected, err := DetectESOAddonPath()
		if err == nil && detected != "" {
			cfg.Contexts["Live"] = Context{
				Name:      "Live",
				AddonPath: detected,
			}
			cfg.DefaultContext = "Live"
			store.SaveConfig(cfg)
		}
	}

	if cfg.DefaultContext != "" {
		store.activeContext = cfg.DefaultContext
		if ctx, ok := cfg.Contexts[cfg.DefaultContext]; ok {
			store.addonPath = ctx.AddonPath
		}
	}

	// Ensure addon path exists if configured
	if store.addonPath != "" {
		os.MkdirAll(store.addonPath, 0755)
	}

	return store, nil
}

// GetActiveContext returns the name of the active context.
func (s *LocalStore) GetActiveContext() string {
	viperMu.Lock()
	defer viperMu.Unlock()
	return s.activeContext
}

func (s *LocalStore) getAddonPath() string {
	viperMu.Lock()
	defer viperMu.Unlock()
	return s.addonPath
}

// SetActiveContext changes the active context and re-evaluates the addon path.
func (s *LocalStore) SetActiveContext(name string) error {
	viperMu.Lock()
	defer viperMu.Unlock()

	cfg, err := s.getConfigLocked()
	if err != nil {
		return err
	}

	ctx, ok := cfg.Contexts[name]
	if !ok {
		// Fallback for case-insensitivity since Viper lowercases map keys
		for k, v := range cfg.Contexts {
			if strings.EqualFold(k, name) {
				ctx = v
				ok = true
				break
			}
		}
	}
	if !ok {
		return fmt.Errorf("context not found: %s", name)
	}

	s.activeContext = name
	s.addonPath = ctx.AddonPath

	// Ensure addon path exists
	if s.addonPath != "" {
		os.MkdirAll(s.addonPath, 0755)
	}

	// Persist as the default context for next startup
	cfg.DefaultContext = name
	return s.saveConfigLocked(cfg)
}

// resolveCompanionAddonID checks if a directory or manifest title matches one of the official Mundus companion addons.
func resolveCompanionAddonID(folderName, manifestTitle string) string {
	fLower := strings.ToLower(folderName)
	tLower := strings.ToLower(manifestTitle)

	companions := []struct {
		folders []string
		title   string
		id      string
	}{
		{folders: []string{"!mundusprofiler", "mundusprofiler"}, title: "mundus profiler", id: "mundus:mundus-profiler"},
		{folders: []string{"!mundusinspector", "mundusinspector"}, title: "mundus inspector", id: "mundus:mundus-inspector"},
		{folders: []string{"!mundusreporter", "mundusreporter"}, title: "mundus reporter", id: "mundus:mundus-reporter"},
		{folders: []string{"!mundusadvisor", "mundusadvisor"}, title: "mundus advisor", id: "mundus:mundus-advisor"},
	}

	for _, c := range companions {
		if tLower == c.title {
			return c.id
		}
		for _, f := range c.folders {
			if fLower == f {
				return c.id
			}
		}
	}
	return ""
}

// ListInstalled scans the addon directory and returns installed addons.
//
// Dependency resolution uses a two-pass approach to avoid false positives:
//
//  1. First pass — collect every top-level folder name present in the AddOns
//     directory (both raw and API-version-normalized forms) into an installed
//     key set.
//
//  2. Second pass — parse each addon's manifest and filter its DependsOn list
//     so that only names that are NOT already present as a top-level folder are
//     kept. This eliminates bundled sub-folders (e.g. a helper library shipped
//     inside the same ZIP) without requiring any hardcoded name lists.
func (s *LocalStore) ListInstalled() ([]domain.Addon, error) {
	var addons []domain.Addon
	baseAddonPath := s.getAddonPath()

	entries, err := os.ReadDir(baseAddonPath)
	if err != nil {
		if os.IsNotExist(err) {
			return addons, nil
		}
		return nil, err
	}

	// --- Pass 1: build the set of top-level and bundled folder names ---
	// We index both the raw lowercased name and the API-version-normalized form
	// so that a dependency declared as "LibFoo-1.0" is recognised when the
	// folder is simply named "LibFoo", and vice-versa.
	//
	// Two sources are indexed:
	//   a) Every top-level folder in the AddOns directory (separately installed addons/libs).
	//   b) Every immediate sub-folder of each top-level addon folder (bundled helpers
	//      that are shipped inside the same ZIP and extracted alongside the main addon,
	//      e.g. CombatMetronome/DariansUtilities/ or CombatMetronome/LibCInteraction/).
	//
	// We want to distinguish between these:
	// - Top-level installed folders should NOT filter out dependencies, because
	//   those are real, separate dependencies that happen to be installed. We need to
	//   keep them in the Dependencies list so the UI and dependency graph can trace them.
	// - Bundled sub-folders should be filtered out, because they are inside another
	//   addon's folder and are not separately installable/manageable addons.
	topLevelFolders := make(map[string]struct{})
	bundledFolders := make(map[string]struct{})

	addTopLevel := func(name string) {
		topLevelFolders[strings.ToLower(name)] = struct{}{}
		topLevelFolders[strings.ToLower(domain.NormalizeDependencyName(name))] = struct{}{}
	}

	addBundled := func(name string) {
		bundledFolders[strings.ToLower(name)] = struct{}{}
		bundledFolders[strings.ToLower(domain.NormalizeDependencyName(name))] = struct{}{}
	}

	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}
		addTopLevel(entry.Name())

		// Index all sub-folder names at any depth within this addon's directory.
		addonPath := filepath.Join(baseAddonPath, entry.Name())
		filepath.WalkDir(addonPath, func(path string, d fs.DirEntry, err error) error {
			if err != nil || !d.IsDir() {
				return nil
			}
			// Skip the top-level directory itself
			if path == addonPath {
				return nil
			}
			addBundled(d.Name())
			return nil
		})
	}

	// isBundledOnly reports whether a declared dependency name is ONLY a bundled
	// sub-folder and NOT a top-level installed folder. If it is a top-level folder,
	// we want to preserve the dependency connection (so it should return false).
	isBundledOnly := func(dep string) bool {
		depLower := strings.ToLower(dep)
		depNorm := strings.ToLower(domain.NormalizeDependencyName(dep))

		_, inTopLevelRaw := topLevelFolders[depLower]
		_, inTopLevelNorm := topLevelFolders[depNorm]
		if inTopLevelRaw || inTopLevelNorm {
			return false
		}

		_, inBundledRaw := bundledFolders[depLower]
		_, inBundledNorm := bundledFolders[depNorm]
		return inBundledRaw || inBundledNorm
	}

	// --- Pass 2: parse each addon and build the result list ---
	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}

		addonPath := filepath.Join(baseAddonPath, entry.Name())
		info, err := entry.Info()
		var installDate int64
		if err == nil {
			installDate = info.ModTime().UnixMilli()
		}
		metaPath := filepath.Join(addonPath, "mundus.json")

		var metadata domain.AddonMetadata
		isManaged := false

		data, err := os.ReadFile(metaPath)
		if err == nil {
			if err := json.Unmarshal(data, &metadata); err == nil {
				isManaged = true
				if metadata.ProviderName == "" {
					if strings.HasPrefix(metadata.ID, "mundus:") {
						metadata.ProviderName = "mundus"
					} else if metadata.ID != "" {
						metadata.ProviderName = "esoui"
					}
				}
			}
		}

		manifestPath := FindManifestPath(addonPath, entry.Name())
		if manifestPath == "" {
			if isManaged {
				status := domain.StatusInstalled
				if metadata.HasConflict {
					status = domain.StatusConflict
				}
				if metadata.InstallDate == 0 {
					metadata.InstallDate = installDate
				}
				addons = append(addons, domain.Addon{
					Metadata:      metadata,
					Status:        status,
					InstalledPath: addonPath,
				})
			}
			continue
		}

		manifest, err := ParseManifest(manifestPath)
		if err != nil {
			if isManaged {
				status := domain.StatusInstalled
				if metadata.HasConflict {
					status = domain.StatusConflict
				}
				if metadata.InstallDate == 0 {
					metadata.InstallDate = installDate
				}
				addons = append(addons, domain.Addon{
					Metadata:      metadata,
					Status:        status,
					InstalledPath: addonPath,
				})
			}
			continue
		}

		// Parse DependsOn and filter out any name that is purely a bundled sub-folder
		// (not installed as a top-level addon folder itself).
		var deps []string
		for _, dep := range ParseDependsOnField(manifest.DependsOn) {
			if !isBundledOnly(dep) {
				deps = append(deps, dep)
			}
		}

		// Check if this folder is an official Mundus companion addon needing self-healing
		companionID := resolveCompanionAddonID(entry.Name(), manifest.Title)
		if companionID != "" && (!isManaged || metadata.ID == "" || metadata.HasConflict) {
			author := manifest.Author
			if author == "" {
				author = "Bherville"
			}
			title := manifest.Title
			if title == "" {
				title = entry.Name()
			}
			metadata = domain.AddonMetadata{
				ID:           companionID,
				Name:         title,
				Author:       author,
				Version:      manifest.Version,
				Description:  manifest.Description,
				Category:     "Utility",
				ProviderName: "mundus",
				InstallDate:  installDate,
				Dependencies: deps,
				HasConflict:  false,
				Conflicts:    nil,
			}
			// Write self-healed metadata to disk
			if b, err := json.MarshalIndent(metadata, "", "  "); err == nil {
				_ = os.WriteFile(metaPath, b, 0644)
			}
			isManaged = true
		}

		if isManaged {
			// Backfill any missing fields from the local .txt manifest
			if metadata.Name == "" && manifest.Title != "" {
				metadata.Name = manifest.Title
			}
			if metadata.Author == "" && manifest.Author != "" {
				metadata.Author = manifest.Author
			}
			if metadata.Version == "" && manifest.Version != "" {
				metadata.Version = manifest.Version
			}
			if metadata.Description == "" && manifest.Description != "" {
				metadata.Description = manifest.Description
			}

			// ESOUI API doesn't provide dependencies, so we always populate them from the manifest.
			metadata.Dependencies = deps
			if metadata.InstallDate == 0 {
				metadata.InstallDate = installDate
			}

			status := domain.StatusInstalled
			if metadata.HasConflict {
				status = domain.StatusConflict
			}

			addons = append(addons, domain.Addon{
				Metadata:      metadata,
				Status:        status,
				InstalledPath: addonPath,
				IsLibrary:     manifest.IsLibrary,
				ManifestName:  manifest.Title,
			})
		} else {
			title := manifest.Title
			if title == "" {
				title = entry.Name()
			}

			addons = append(addons, domain.Addon{
				Metadata: domain.AddonMetadata{
					ID:           "", // Empty ID means Unmanaged
					Name:         title,
					Author:       manifest.Author,
					Version:      manifest.Version,
					Description:  manifest.Description,
					Dependencies: deps,
					InstallDate:  installDate,
				},
				Status:        domain.StatusUnmanaged,
				InstalledPath: addonPath,
				IsLibrary:     manifest.IsLibrary,
				ManifestName:  manifest.Title,
			})
		}
	}

	// Self-healing deduplication:
	// If multiple folders claim the same non-empty metadata.ID, elect the best-matching canonical folder.
	// For all other folders, remove the erroneous mundus.json and convert them back to Unmanaged.
	idToIndices := make(map[string][]int)
	for i, addon := range addons {
		if addon.Status != domain.StatusUnmanaged && addon.Metadata.ID != "" {
			idToIndices[addon.Metadata.ID] = append(idToIndices[addon.Metadata.ID], i)
		}
	}

	for _, indices := range idToIndices {
		if len(indices) <= 1 {
			continue
		}

		// Score each candidate
		bestIdx := indices[0]
		var bestScore int64 = -1

		for _, idx := range indices {
			candidate := addons[idx]
			var score int64 = 0
			fn := filepath.Base(candidate.InstalledPath)

			// 1. Manifest title matches metadata.Name
			if candidate.ManifestName != "" && strings.EqualFold(candidate.ManifestName, candidate.Metadata.Name) {
				score += 10000000000000
			}
			// 2. Folder name matches metadata.Name
			cleanMeta := strings.ToLower(domain.CleanString(candidate.Metadata.Name))
			cleanMeta = strings.ReplaceAll(cleanMeta, " ", "")
			cleanFn := strings.ToLower(domain.CleanString(fn))
			cleanFn = strings.ReplaceAll(cleanFn, " ", "")
			if cleanFn == cleanMeta {
				score += 5000000000000
			}
			// 3. Folder library status matches metadata library status
			metaIsLib := strings.HasPrefix(strings.ToLower(candidate.Metadata.Name), "lib")
			fnIsLib := strings.HasPrefix(strings.ToLower(fn), "lib")
			if metaIsLib && fnIsLib {
				score += 2000000000000
			}
			// 4. Incorporate InstallDate directly (millisecond epoch timestamp)
			score += candidate.Metadata.InstallDate

			if score > bestScore {
				bestScore = score
				bestIdx = idx
			}
		}

		// Revert non-winners to Unmanaged and delete their invalid mundus.json
		for _, idx := range indices {
			if idx == bestIdx {
				continue
			}
			duplicate := &addons[idx]
			metaPath := filepath.Join(duplicate.InstalledPath, "mundus.json")
			_ = os.Remove(metaPath)

			// Re-parse local manifest if available to restore true local identity
			folderName := filepath.Base(duplicate.InstalledPath)
			manifestTitle := duplicate.ManifestName
			manifestAuthor := ""
			manifestVersion := ""
			manifestDesc := ""
			var manifestDeps []string

			mPath := FindManifestPath(duplicate.InstalledPath, folderName)
			if mPath != "" {
				if manifest, err := ParseManifest(mPath); err == nil {
					if manifest.Title != "" {
						manifestTitle = manifest.Title
					}
					manifestAuthor = manifest.Author
					manifestVersion = manifest.Version
					manifestDesc = manifest.Description
					for _, dep := range ParseDependsOnField(manifest.DependsOn) {
						if !isBundledOnly(dep) {
							manifestDeps = append(manifestDeps, dep)
						}
					}
				}
			}

			if manifestTitle == "" {
				manifestTitle = folderName
			}

			duplicate.Status = domain.StatusUnmanaged
			duplicate.ManifestName = manifestTitle
			duplicate.Metadata = domain.AddonMetadata{
				ID:           "",
				Name:         manifestTitle,
				Author:       manifestAuthor,
				Version:      manifestVersion,
				Description:  manifestDesc,
				Dependencies: manifestDeps,
				InstallDate:  duplicate.Metadata.InstallDate,
			}
		}
	}

	return addons, nil
}

// selectPrimaryAddonDir chooses the main addon directory from a list of directories in an archive.
// It matches directory name or manifest title against the metadata Name, preferring non-library folders.
func selectPrimaryAddonDir(basePath string, dirs []string, metadata domain.AddonMetadata) string {
	if len(dirs) == 1 {
		return dirs[0]
	}

	cleanMetaName := strings.ToLower(domain.CleanString(metadata.Name))
	cleanMetaName = strings.ReplaceAll(cleanMetaName, " ", "")

	// 1. Direct match with folder name
	for _, dir := range dirs {
		cleanDir := strings.ToLower(dir)
		if cleanDir == cleanMetaName || strings.ReplaceAll(cleanDir, " ", "") == cleanMetaName {
			return dir
		}
	}

	// 2. Match via manifest title
	for _, dir := range dirs {
		dirPath := filepath.Join(basePath, dir)
		mPath := FindManifestPath(dirPath, dir)
		if mPath != "" {
			if manifest, err := ParseManifest(mPath); err == nil && manifest.Title != "" {
				cleanTitle := strings.ToLower(domain.CleanString(manifest.Title))
				cleanTitle = strings.ReplaceAll(cleanTitle, " ", "")
				if cleanTitle == cleanMetaName {
					return dir
				}
			}
		}
	}

	// 3. Fallback: prefer folder not starting with "Lib"
	for _, dir := range dirs {
		if !strings.HasPrefix(strings.ToLower(dir), "lib") {
			return dir
		}
	}

	return dirs[0]
}

// Install extracts the addon archive and registers it.
// The archive contents usually have the top-level folder inside the ZIP.
// ESOUI ZIPs extract into a folder. We don't want to create an extra nested folder.
func (s *LocalStore) Install(metadata domain.AddonMetadata, archiveBytes []byte) error {
	baseAddonPath := s.getAddonPath()

	// Extract zip archive directly into AddOn directory
	// The zip itself contains the addon folder(s)
	if err := s.extractZip(archiveBytes, baseAddonPath); err != nil {
		return fmt.Errorf("failed to extract addon: %w", err)
	}

	// We don't exactly know what folder it extracted into just from the zip (though we could inspect).
	// But usually, AddonMetadata.ID is not the folder name. Wait, if it's not the folder name, how do we write mundus.json?
	// We MUST find out which folder it extracted to!
	// Let's inspect the ZIP to find the top level directories.
	dirs, err := getZipTopLevelDirs(archiveBytes)
	if err != nil || len(dirs) == 0 {
		return fmt.Errorf("could not determine extracted directories")
	}

	// Update the InstallDate to now
	metadata.InstallDate = time.Now().UnixMilli()

	primaryDir := selectPrimaryAddonDir(baseAddonPath, dirs, metadata)

	// Write mundus.json to the primary directory
	metaDataBytes, err := json.MarshalIndent(metadata, "", "  ")
	if err != nil {
		return err
	}

	primaryMetaPath := filepath.Join(baseAddonPath, primaryDir, "mundus.json")
	if err := os.WriteFile(primaryMetaPath, metaDataBytes, 0644); err != nil {
		return err
	}

	// For secondary directories in the archive and any other directories in the addons folder
	// that previously claimed this ID, clean up mundus.json so they do not duplicate the addon ID/name.
	if allEntries, readErr := os.ReadDir(baseAddonPath); readErr == nil {
		for _, entry := range allEntries {
			if !entry.IsDir() || entry.Name() == primaryDir {
				continue
			}
			metaPath := filepath.Join(baseAddonPath, entry.Name(), "mundus.json")
			if data, err := os.ReadFile(metaPath); err == nil {
				var oldMeta domain.AddonMetadata
				if json.Unmarshal(data, &oldMeta) == nil && (oldMeta.ID == metadata.ID || oldMeta.ID == "") {
					_ = os.Remove(metaPath)
				}
			}
		}
	}

	return nil
}

// Remove uninstalls an addon by deleting its directory.
func (s *LocalStore) Remove(id string) error {
	installed, err := s.ListInstalled()
	if err != nil {
		return err
	}

	removed := false
	for _, addon := range installed {
		// Match by ESOUI ID
		if addon.Metadata.ID != "" && addon.Metadata.ID == id {
			if err := os.RemoveAll(addon.InstalledPath); err == nil {
				removed = true
			}
		} else if filepath.Base(addon.InstalledPath) == id {
			// Fallback: match by folder name
			if err := os.RemoveAll(addon.InstalledPath); err == nil {
				removed = true
			}
		}
	}

	if removed {
		return nil
	}

	return fmt.Errorf("addon not found with id or folder name: %s", id)
}

// UpdateAddonMetadata saves the modified metadata to mundus.json.
func (s *LocalStore) UpdateAddonMetadata(addon domain.Addon) error {
	metaPath := filepath.Join(addon.InstalledPath, "mundus.json")
	metaDataBytes, err := json.MarshalIndent(addon.Metadata, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(metaPath, metaDataBytes, 0644)
}

// FindManifestPath attempts to locate the manifest file robustly, handling case sensitivity and .addon extensions.
func FindManifestPath(addonPath, entryName string) string {
	exact := filepath.Join(addonPath, entryName+".txt")
	if _, err := os.Stat(exact); err == nil {
		return exact
	}

	addonExt := filepath.Join(addonPath, entryName+".addon")
	if _, err := os.Stat(addonExt); err == nil {
		return addonExt
	}

	entries, err := os.ReadDir(addonPath)
	if err == nil {
		for _, f := range entries {
			if !f.IsDir() {
				lname := strings.ToLower(f.Name())
				if strings.HasSuffix(lname, ".txt") || strings.HasSuffix(lname, ".addon") {
					return filepath.Join(addonPath, f.Name())
				}
			}
		}
	}

	return ""
}

// extractZip is a helper to extract zip archives to a target directory.
// It includes ZipSlip path traversal protection.
func (s *LocalStore) extractZip(zipData []byte, targetDir string) error {
	// Create a reader from bytes
	reader := bytes.NewReader(zipData)
	zr, err := zip.NewReader(reader, int64(len(zipData)))
	if err != nil {
		return err
	}

	for _, file := range zr.File {
		fpath := filepath.Join(targetDir, file.Name)

		// ZipSlip protection: ensure extracted path is within target directory
		relPath, err := filepath.Rel(targetDir, fpath)
		if err != nil || strings.HasPrefix(relPath, "..") {
			return fmt.Errorf("illegal file path in archive: %s", file.Name)
		}

		if file.FileInfo().IsDir() {
			os.MkdirAll(fpath, file.Mode())
			continue
		}

		// Ensure parent directory exists
		if err := os.MkdirAll(filepath.Dir(fpath), 0755); err != nil {
			return err
		}

		// Extract file
		outFile, err := os.OpenFile(fpath, os.O_WRONLY|os.O_CREATE|os.O_TRUNC, file.Mode())
		if err != nil {
			return err
		}

		rc, err := file.Open()
		if err != nil {
			outFile.Close()
			return err
		}

		_, err = io.Copy(outFile, rc)
		outFile.Close()
		rc.Close()

		if err != nil {
			return err
		}
	}

	return nil
}

// getZipTopLevelDirs returns a list of top-level directories found in a ZIP archive.
func getZipTopLevelDirs(zipData []byte) ([]string, error) {
	reader := bytes.NewReader(zipData)
	zr, err := zip.NewReader(reader, int64(len(zipData)))
	if err != nil {
		return nil, err
	}

	dirSet := make(map[string]bool)
	for _, file := range zr.File {
		parts := strings.SplitN(file.Name, "/", 2)
		if len(parts) > 0 && parts[0] != "" {
			dirSet[parts[0]] = true
		}
	}

	var dirs []string
	for dir := range dirSet {
		dirs = append(dirs, dir)
	}

	return dirs, nil
}

// IsServiceEnabled checks whether the given privacy service is enabled.
func (s *LocalStore) IsServiceEnabled(id privacy.ServiceID) bool {
	cfg, err := s.GetConfig()
	if err != nil {
		return false
	}
	return cfg.IsServiceEnabled(id)
}

