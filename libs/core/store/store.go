package store

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"

	"github.com/mundus-app/mundus/libs/core/domain"
)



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
}

// LocalStore implements the LocalStorer interface for filesystem operations.
type LocalStore struct {
	basePath   string // Base directory for app data
	addonPath  string // Directory where addons are installed
	configPath string // Path to config file
}

// NewLocalStore creates a new LocalStore instance.
// It initializes directories under the user's home directory.
func NewLocalStore() (*LocalStore, error) {
	// Use a standard app data location (expandable to ~/.config/mundus on Linux, etc.)
	homeDir, err := os.UserHomeDir()
	if err != nil {
		return nil, err
	}

	basePath := filepath.Join(homeDir, ".mundus")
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

	if cfg.AddonPath == "" {
		detected, err := DetectESOAddonPath()
		if err == nil && detected != "" {
			cfg.AddonPath = detected
			store.SaveConfig(cfg)
		}
	}

	store.addonPath = cfg.AddonPath

	// Ensure addon path exists if configured
	if store.addonPath != "" {
		os.MkdirAll(store.addonPath, 0755)
	}

	return store, nil
}

// ListInstalled scans the addon directory and returns installed addons.
func (s *LocalStore) ListInstalled() ([]domain.Addon, error) {
	var addons []domain.Addon

	entries, err := os.ReadDir(s.addonPath)
	if err != nil {
		if os.IsNotExist(err) {
			return addons, nil
		}
		return nil, err
	}

	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}

		addonPath := filepath.Join(s.addonPath, entry.Name())
		metaPath := filepath.Join(addonPath, "mundus.json")
		data, err := os.ReadFile(metaPath)
		if err == nil {
			var metadata domain.AddonMetadata
			if err := json.Unmarshal(data, &metadata); err == nil {
				// Always use the actual installed version from the manifest, 
				// as mundus.json might have the remote version from the time of linking
				manifestPath := findManifestPath(addonPath, entry.Name())
				if manifestPath != "" {
					if manifest, err := ParseManifest(manifestPath); err == nil && manifest.Version != "" {
						metadata.Version = manifest.Version
					}
				}

				status := domain.StatusInstalled
				if metadata.HasConflict {
					status = domain.StatusConflict
				}

				addons = append(addons, domain.Addon{
					Metadata:      metadata,
					Status:        status,
					InstalledPath: addonPath,
				})
				continue
			}
		}

		// Fallback: unmanaged addon (no mundus.json)
		manifestPath := findManifestPath(addonPath, entry.Name())
		if manifestPath == "" {
			continue
		}
		if manifest, err := ParseManifest(manifestPath); err == nil {
			title := manifest.Title
			if title == "" {
				title = entry.Name()
			}
			
			// Parse DependsOn
			var deps []string
			if manifest.DependsOn != "" {
				for _, dep := range strings.Fields(manifest.DependsOn) {
					// Remove version bounds like >=31
					cleanDep := strings.Split(dep, ">=")[0]
					cleanDep = strings.Split(cleanDep, "<=")[0]
					cleanDep = strings.Split(cleanDep, "==")[0]
					if cleanDep != "" {
						deps = append(deps, cleanDep)
					}
				}
			}

			addons = append(addons, domain.Addon{
				Metadata: domain.AddonMetadata{
					ID:           "", // Empty ID means Unmanaged
					Name:         title,
					Author:       manifest.Author,
					Version:      manifest.Version,
					Description:  manifest.Description,
					Dependencies: deps,
				},
				Status:        "Unmanaged",
				InstalledPath: addonPath,
			})
		}
	}

	return addons, nil
}

// Install extracts the addon archive and registers it.
// The archive contents usually have the top-level folder inside the ZIP.
// ESOUI ZIPs extract into a folder. We don't want to create an extra nested folder.
func (s *LocalStore) Install(metadata domain.AddonMetadata, archiveBytes []byte) error {
	// Extract zip archive directly into AddOn directory
	// The zip itself contains the addon folder(s)
	if err := s.extractZip(archiveBytes, s.addonPath); err != nil {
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

	// Write mundus.json to all extracted top-level directories
	metaDataBytes, err := json.MarshalIndent(metadata, "", "  ")
	if err != nil {
		return err
	}

	for _, dir := range dirs {
		addonDir := filepath.Join(s.addonPath, dir)
		metaPath := filepath.Join(addonDir, "mundus.json")
		os.WriteFile(metaPath, metaDataBytes, 0644)
	}

	return nil
}

// Remove uninstalls an addon by deleting its directory.
func (s *LocalStore) Remove(id string) error {
	installed, err := s.ListInstalled()
	if err != nil {
		return err
	}

	for _, addon := range installed {
		// Match by ESOUI ID
		if addon.Metadata.ID != "" && addon.Metadata.ID == id {
			return os.RemoveAll(addon.InstalledPath)
		}
		// Fallback: match by folder name
		if filepath.Base(addon.InstalledPath) == id {
			return os.RemoveAll(addon.InstalledPath)
		}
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



// findManifestPath attempts to locate the manifest file robustly, handling case sensitivity and .addon extensions.
func findManifestPath(addonPath, entryName string) string {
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
