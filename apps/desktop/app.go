package main

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"
	"unicode"

	"github.com/pkg/browser"

	"github.com/wailsapp/wails/v2/pkg/runtime"

	"github.com/mundus-app/mundus/libs/core/backup"
	"github.com/mundus-app/mundus/libs/core/domain"
	"github.com/mundus-app/mundus/libs/core/export"
	importaddon "github.com/mundus-app/mundus/libs/core/import"
	"github.com/mundus-app/mundus/libs/core/manager"
	"github.com/mundus-app/mundus/libs/core/profile"
	"github.com/mundus-app/mundus/libs/core/provider/esoui"
	"github.com/mundus-app/mundus/libs/core/queue"
	"github.com/mundus-app/mundus/libs/core/store"
)

// App is the Go entry point for the Wails desktop host.
type App struct {
	ctx      context.Context
	addonm   *manager.AddonManager
	backupm  *backup.Manager
	profilem *profile.Manager
	storer   store.LocalStorer
	queuem   *queue.Manager
}

// NewApp creates a new App instance.
func NewApp() *App {
	return &App{}
}

// startup is called when the app starts.
func (a *App) startup(ctx context.Context) {
	a.ctx = ctx

	// Initialize local storage
	localStorage, err := store.NewLocalStore()
	if err != nil {
		runtime.EventsEmit(ctx, "app-error", "Failed to initialize local store: "+err.Error())
		return
	}
	a.storer = localStorage

	// Initialize ESOUI provider
	provider := esoui.NewESOUIProvider()
	a.addonm = manager.New(provider, a.storer)

	// Initialize backup manager
	a.backupm = backup.NewManager(a.storer)

	// Initialize profile manager
	a.profilem = profile.NewManager(a.storer)

	// Initialize queue manager
	a.queuem = queue.NewManager()
	if cfg, err := a.storer.GetConfig(); err == nil {
		a.queuem.SetDownloadConcurrency(cfg.QueueConcurrentDownloads)
	}
	a.queuem.Start(ctx)
}

// shutdown is called when the app shuts down.
func (a *App) shutdown(ctx context.Context) {
}

// === Wails-Exposed Methods ===

// GetSettings returns the current application configuration.
func (a *App) GetSettings() (store.Config, error) {
	if a.storer == nil {
		return store.Config{}, fmt.Errorf("store not initialized")
	}
	return a.storer.GetConfig()
}

// SaveSettings persists the application configuration.
func (a *App) SaveSettings(cfg store.Config) error {
	if a.storer == nil {
		return fmt.Errorf("store not initialized")
	}

	// Re-initialize provider and manager
	provider := esoui.NewESOUIProvider()
	a.addonm = manager.New(provider, a.storer)
	
	if a.queuem != nil {
		a.queuem.SetDownloadConcurrency(cfg.QueueConcurrentDownloads)
	}

	return a.storer.SaveConfig(cfg)
}

// SetWindowTheme updates the native window titlebar theme.
func (a *App) SetWindowTheme(theme string) {
	switch theme {
	case "dark":
		runtime.WindowSetDarkTheme(a.ctx)
	case "light":
		runtime.WindowSetLightTheme(a.ctx)
	default:
		runtime.WindowSetSystemDefaultTheme(a.ctx)
	}
}

// SelectAddonDir opens a native directory picker dialog for the user to select their ESO AddOns folder.
func (a *App) SelectAddonDir() (string, error) {
	path, err := runtime.OpenDirectoryDialog(a.ctx, runtime.OpenDialogOptions{
		Title: "Select ESO AddOns Directory",
	})
	return path, err
}

// SelectSavedVariablesDir opens a native directory picker dialog for the user to select their ESO SavedVariables folder.
func (a *App) SelectSavedVariablesDir() (string, error) {
	path, err := runtime.OpenDirectoryDialog(a.ctx, runtime.OpenDialogOptions{
		Title: "Select ESO SavedVariables Directory",
	})
	return path, err
}

// SelectBackupDir opens a native directory picker dialog for the user to select their Backup folder.
func (a *App) SelectBackupDir() (string, error) {
	path, err := runtime.OpenDirectoryDialog(a.ctx, runtime.OpenDialogOptions{
		Title: "Select Backup Directory",
	})
	return path, err
}

// GetBackups returns all available backups.
func (a *App) GetBackups() ([]backup.BackupMeta, error) {
	return a.backupm.ListBackups()
}

// CreateBackup creates a new backup of the SavedVariables directory.
func (a *App) CreateBackup(name string) error {
	return a.backupm.CreateBackup(name)
}

// RestoreBackup restores a backup, overwriting current SavedVariables.
func (a *App) RestoreBackup(filename string) error {
	return a.backupm.RestoreBackup(filename)
}

// DeleteBackup removes a backup file.
func (a *App) DeleteBackup(filename string) error {
	return a.backupm.DeleteBackup(filename)
}

// AuthenticateGDrive begins the OAuth flow for Google Drive.
func (a *App) AuthenticateGDrive() error {
	return backup.AuthenticateGDrive(a.storer)
}

// OpenBackupFolder opens the backup directory in the OS file explorer or browser.
func (a *App) OpenBackupFolder() error {
	loc, typ, err := a.backupm.GetStorageLocation()
	if err != nil {
		return err
	}
	
	if typ == "url" {
		runtime.BrowserOpenURL(a.ctx, loc)
		return nil
	}
	
	// Ensure the directory exists before trying to open it locally
	os.MkdirAll(loc, 0755)
	return browser.OpenFile(loc)
}

// ListProfiles returns all saved AddOn profiles.
func (a *App) ListProfiles() ([]profile.Profile, error) {
	return a.profilem.ListProfiles()
}

// SaveProfile creates a new profile from the current AddOnSettings.txt
func (a *App) SaveProfile(name string) error {
	return a.profilem.SaveProfile(name)
}

// ApplyProfile overwrites AddOnSettings.txt with a saved profile.
func (a *App) ApplyProfile(id string) error {
	return a.profilem.ApplyProfile(id)
}

// DeleteProfile removes a saved profile.
func (a *App) DeleteProfile(id string) error {
	return a.profilem.DeleteProfile(id)
}

// SearchAddons searches for addons by query string.
func (a *App) SearchAddons(query string) ([]manager.AddonMetadata, error) {
	return a.addonm.Search(query)
}

// ListInstalledAddons returns all locally installed addons.
func (a *App) ListInstalledAddons() ([]manager.Addon, error) {
	return a.addonm.ListInstalled()
}

// InstallAddon downloads and installs an addon by ID.
func (a *App) InstallAddon(id string) error {
	_, err := a.addonm.Install(id)
	return err
}

// extractIDFromURL is a helper to pull the ESOUI ID out of a URL or raw ID string.
func extractIDFromURL(url string) string {
	// If it's just numbers, return it
	if match := regexp.MustCompile(`^\d+$`).FindString(url); match != "" {
		return match
	}
	// Extract from URL (e.g. info477)
	match := regexp.MustCompile(`info(\d+)`).FindStringSubmatch(url)
	if len(match) > 1 {
		return match[1]
	}
	// Extract from generic file link
	match = regexp.MustCompile(`fileid=(\d+)`).FindStringSubmatch(url)
	if len(match) > 1 {
		return match[1]
	}
	return ""
}

// InstallFromURL downloads and installs an addon by ESOUI URL or ID.
func (a *App) InstallFromURL(url string) error {
	id := extractIDFromURL(url)
	if id == "" {
		return fmt.Errorf("invalid ESOUI URL or ID")
	}
	return a.InstallAddon(id)
}

// LinkUnmanagedAddon links an unmanaged local folder to an ESOUI ID by downloading its metadata and writing mundus.json.
func (a *App) LinkUnmanagedAddon(folderName string, url string) error {
	id := extractIDFromURL(url)
	if id == "" {
		return fmt.Errorf("invalid ESOUI URL or ID")
	}

	// Fetch details from ESOUI
	provider := esoui.NewESOUIProvider()
	metadata, err := provider.GetAddon(id)
	if err != nil {
		return fmt.Errorf("failed to fetch addon details: %w", err)
	}

	// Write mundus.json
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return err
	}
	metaPath := filepath.Join(cfg.AddonPath, folderName, "mundus.json")
	metaDataBytes, err := json.MarshalIndent(metadata, "", "  ")
	if err != nil {
		return err
	}

	return os.WriteFile(metaPath, metaDataBytes, 0644)
}

// LinkUnmanagedWithConflict writes a mundus.json to flag that there are multiple potential matches.
func (a *App) LinkUnmanagedWithConflict(folderName string, title string, matches []esoui.APIAddon) error {
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return err
	}

	conflicts := []domain.AddonMetadata{}
	for _, m := range matches {
		conflicts = append(conflicts, m.ToAddonMetadata())
	}

	metadata := domain.AddonMetadata{
		Name:        title,
		HasConflict: true,
		Conflicts:   conflicts,
	}

	metaPath := filepath.Join(cfg.AddonPath, folderName, "mundus.json")
	metaDataBytes, err := json.MarshalIndent(metadata, "", "  ")
	if err != nil {
		return err
	}

	return os.WriteFile(metaPath, metaDataBytes, 0644)
}

// ImportMinionConfig opens a file dialog to parse a minion.xml file and links all found addons.
func (a *App) ImportMinionConfig() error {
	defaultDir := ""
	if home, err := os.UserHomeDir(); err == nil {
		defaultDir = filepath.Join(home, ".minion")
	}

	opts := runtime.OpenDialogOptions{
		Title: "Select minion.xml",
		DefaultDirectory: defaultDir,
		Filters: []runtime.FileFilter{
			{
				DisplayName: "Minion Config (*.xml)",
				Pattern:     "*.xml",
			},
		},
	}
	xmlPath, err := runtime.OpenFileDialog(a.ctx, opts)
	if err != nil {
		return fmt.Errorf("failed to open file dialog: %w", err)
	}
	if xmlPath == "" {
		return nil // User cancelled
	}

	data, err := os.ReadFile(xmlPath)
	if err != nil {
		return err
	}

	matches := regexp.MustCompile(`(?i)<addon[^>]*\buid="(\d+)"`).FindAllStringSubmatch(string(data), -1)
	if len(matches) == 0 {
		return fmt.Errorf("no addons found in minion.xml")
	}

	a.queuem.Add(queue.TypeMinionImport, "Importing from Minion", func(ctx context.Context, setName func(string), progress func(string)) error {
		var errs []string
		for i, match := range matches {
			select {
			case <-ctx.Done():
				return fmt.Errorf("cancelled")
			default:
			}

			uid := match[1]
			progress(fmt.Sprintf("[%d/%d] Importing Addon ID: %s", i+1, len(matches), uid))
			
			if err := a.InstallAddon(uid); err != nil {
				errs = append(errs, fmt.Sprintf("ID %s: %v", uid, err))
			}
		}

		runtime.EventsEmit(a.ctx, "update-check-finished")

		if len(errs) > 0 {
			return fmt.Errorf("imported with errors:\n%s", strings.Join(errs, "\n"))
		}
		return nil
	})

	return nil
}

func normalizeTokens(s string) []string {
	f := func(c rune) bool {
		return !unicode.IsLetter(c) && !unicode.IsNumber(c)
	}
	words := strings.FieldsFunc(s, f)
	var tokens []string
	for _, w := range words {
		w = strings.ToLower(w)
		// Naive plural stripping
		if len(w) > 3 && strings.HasSuffix(w, "s") {
			w = w[:len(w)-1]
		}
		tokens = append(tokens, w)
	}
	return tokens
}

func getFuzzyMatchRatio(searchTitle, resultTitle string) float64 {
	searchTokens := normalizeTokens(searchTitle)
	resultTokens := normalizeTokens(resultTitle)

	if len(searchTokens) == 0 && len(resultTokens) == 0 {
		return 1.0
	}
	if len(searchTokens) == 0 || len(resultTokens) == 0 {
		return 0.0
	}

	matchCount := 0
	for _, st := range searchTokens {
		for _, rt := range resultTokens {
			if st == rt {
				matchCount++
				break
			}
		}
	}

	return float64(matchCount*2) / float64(len(searchTokens)+len(resultTokens))
}

func splitCamelCase(s string) string {
	camelCaseRegex1 := regexp.MustCompile(`([a-z])([A-Z])`)
	s = camelCaseRegex1.ReplaceAllString(s, "${1} ${2}")

	camelCaseRegex2 := regexp.MustCompile(`([A-Z])([A-Z][a-z])`)
	s = camelCaseRegex2.ReplaceAllString(s, "${1} ${2}")
	
	return s
}

func cleanAndGenerateQueries(title, version string) []string {
	queries := []string{}
	queries = append(queries, title) // original

	// 1. Remove text in brackets/parentheses
	bracketRegex := regexp.MustCompile(`\[.*?\]|\(.*?\)|<.*?>`)
	noBrackets := bracketRegex.ReplaceAllString(title, " ")

	// 2. Split CamelCase
	cleanTitle := splitCamelCase(noBrackets)

	// 3. Remove version strings if present
	if version != "" {
		cleanTitle = strings.ReplaceAll(cleanTitle, "v"+version, "")
		cleanTitle = strings.ReplaceAll(cleanTitle, version, "")
	}

	// 4. Split by common separators
	if strings.Contains(cleanTitle, " - ") {
		parts := strings.Split(cleanTitle, " - ")
		cleanTitle = parts[0]
	} else if strings.Contains(cleanTitle, "|") {
		parts := strings.Split(cleanTitle, "|")
		cleanTitle = parts[0]
	}

	// 5. Replace non-alphanumeric with space
	nonAlphaRegex := regexp.MustCompile(`[^a-zA-Z0-9\s]`)
	cleanTitle = nonAlphaRegex.ReplaceAllString(cleanTitle, " ")

	// 6. Collapse spaces
	spaceRegex := regexp.MustCompile(`\s+`)
	cleanTitle = spaceRegex.ReplaceAllString(cleanTitle, " ")
	cleanTitle = strings.TrimSpace(cleanTitle)

	if cleanTitle != "" && cleanTitle != title {
		queries = append(queries, cleanTitle)
	}

	// 7. Generate partial queries
	words := strings.Fields(cleanTitle)
	if len(words) > 2 {
		queries = append(queries, strings.Join(words[:2], " "))
	}
	if len(words) > 3 {
		queries = append(queries, strings.Join(words[:3], " "))
	}

	return queries
}

// AutoLinkUnmanaged runs a synchronous auto-link. (Deprecated: use QueueAutoLink)
func (a *App) AutoLinkUnmanaged() (int, error) {
	return a.autoLinkUnmanaged(a.ctx, func(progress string) {
		runtime.EventsEmit(a.ctx, "unmanaged_scan_progress", progress)
	})
}

type DependencyResolution struct {
	Results     []esoui.APIAddon `json:"results"`
	BestMatchID string           `json:"best_match_id"`
}

// SearchDependency searches for a dependency and returns potential matches and the best fuzzy match ID.
func (a *App) SearchDependency(depName string) (*DependencyResolution, error) {
	client := esoui.NewClient()
	
	queries := cleanAndGenerateQueries(depName, "")
	
	var results []esoui.APIAddon
	var err error
	
	for _, q := range queries {
		if len(q) < 4 {
			continue
		}
		results, err = client.Search(q)
		if err == nil && len(results) > 0 {
			break
		}
	}
	
	if err != nil && len(results) == 0 {
		return nil, err
	}

	bestMatchID := ""
	bestMatchRatio := -1.0
	for _, res := range results {
		if strings.EqualFold(res.UIName, depName) {
			bestMatchID = res.UIID
			break
		}
		
		ratio := getFuzzyMatchRatio(depName, res.UIName)
		if len(queries) > 1 {
			cRatio := getFuzzyMatchRatio(queries[1], res.UIName)
			if cRatio > ratio {
				ratio = cRatio
			}
		}
		
		if ratio >= 0.70 && ratio > bestMatchRatio {
			bestMatchRatio = ratio
			bestMatchID = res.UIID
		}
	}

	return &DependencyResolution{
		Results:     results,
		BestMatchID: bestMatchID,
	}, nil
}

func (a *App) autoLinkUnmanaged(ctx context.Context, progress func(string)) (int, error) {
	addons, err := a.ListInstalledAddons()
	if err != nil {
		return 0, err
	}

	client := esoui.NewClient()
	resolvedCount := 0
	conflictCount := 0

	// Count unmanaged addons first
	var unmanaged []domain.Addon
	for _, addon := range addons {
		if addon.Status == "Unmanaged" {
			unmanaged = append(unmanaged, addon)
		}
	}

	if len(unmanaged) == 0 {
		return 0, nil
	}

	for i, addon := range unmanaged {
		select {
		case <-ctx.Done():
			return resolvedCount, fmt.Errorf("cancelled")
		default:
		}

		title := addon.Metadata.Name
		folderName := ""
		if addon.InstalledPath != "" {
			parts := strings.Split(addon.InstalledPath, string(os.PathSeparator))
			folderName = parts[len(parts)-1]
		}

		if title == "" {
			title = folderName
		}
		if title == "" {
			continue
		}

		progress(fmt.Sprintf("[%d/%d] Searching for %s...", i+1, len(unmanaged), title))

		queries := cleanAndGenerateQueries(title, addon.Metadata.Version)

		splitFolder := ""
		if folderName != "" && !strings.Contains(folderName, " ") {
			queries = append(queries, folderName)
			splitFolder = splitCamelCase(folderName)
			if splitFolder != folderName {
				queries = append(queries, splitFolder)
			}
		}

		type matchScore struct {
			addon esoui.APIAddon
			ratio float64
		}
		potentialMatchesMap := make(map[string]matchScore)

		matchedID := ""
		hasConflict := false

		for _, q := range queries {
			select {
			case <-ctx.Done():
				return resolvedCount, fmt.Errorf("cancelled")
			default:
			}

			if q == "" || len(q) < 4 {
				continue
			}

			// Add a small delay to respect rate limits
			delayMs := 1000
			if cfg, err := a.storer.GetConfig(); err == nil && cfg.QueueUpdateCheckDelayMs > 0 {
				delayMs = cfg.QueueUpdateCheckDelayMs
			}
			time.Sleep(time.Duration(delayMs) * time.Millisecond)

			results, err := client.Search(q)
			if err != nil || len(results) == 0 {
				continue
			}

			// Try to find an exact or fuzzy match
			for _, res := range results {
				if strings.EqualFold(res.UIName, q) || strings.EqualFold(res.UIName, title) {
					matchedID = res.UIID
					break
				}
				
				ratio := getFuzzyMatchRatio(title, res.UIName)
				if len(queries) > 1 {
					cRatio := getFuzzyMatchRatio(queries[1], res.UIName)
					if cRatio > ratio {
						ratio = cRatio
					}
				}
				if folderName != "" {
					fRatio := getFuzzyMatchRatio(folderName, res.UIName)
					if fRatio > ratio {
						ratio = fRatio
					}
					if splitFolder != "" {
						sRatio := getFuzzyMatchRatio(splitFolder, res.UIName)
						if sRatio > ratio {
							ratio = sRatio
						}
					}
				}
				
				if ratio > 0.50 {
					existing, exists := potentialMatchesMap[res.UIID]
					if !exists || ratio > existing.ratio {
						potentialMatchesMap[res.UIID] = matchScore{addon: res, ratio: ratio}
					}
				}
			}

			if matchedID != "" {
				break
			}
		}

		if matchedID == "" && len(potentialMatchesMap) > 0 {
			var potentialMatches []matchScore
			for _, m := range potentialMatchesMap {
				potentialMatches = append(potentialMatches, m)
			}

			// Sort matches by ratio
			sort.Slice(potentialMatches, func(i, j int) bool {
				return potentialMatches[i].ratio > potentialMatches[j].ratio
			})

			// Take top 5
			topMatches := []esoui.APIAddon{}
			for i, m := range potentialMatches {
				if i >= 5 {
					break
				}
				topMatches = append(topMatches, m.addon)
			}

			if len(topMatches) > 0 {
				hasConflict = true
				err = a.LinkUnmanagedWithConflict(folderName, title, topMatches)
				if err != nil {
					progress(fmt.Sprintf("Failed to link conflict for %s: %v", title, err))
				} else {
					conflictCount++
					progress(fmt.Sprintf("Identified conflicts for %s", title))
				}
				continue
			}
		}

		if matchedID != "" && !hasConflict {
			err = a.LinkUnmanagedAddon(folderName, matchedID)
			if err != nil {
				progress(fmt.Sprintf("Failed to link %s: %v", title, err))
			} else {
				resolvedCount++
				progress(fmt.Sprintf("Successfully linked %s", title))
			}
		} else if !hasConflict {
			progress(fmt.Sprintf("No match found for %s", title))
		}
	}

	return resolvedCount, nil
}

// ExportAddons exports the current list of installed addons to a user-selected file.
// Returns the path the file was saved to, or empty string if cancelled.
func (a *App) ExportAddons(format string) (string, error) {
	addons, err := a.ListInstalledAddons()
	if err != nil {
		return "", fmt.Errorf("failed to list addons: %w", err)
	}

	exporter, err := export.GetExporter(format)
	if err != nil {
		return "", err
	}

	opts := runtime.SaveDialogOptions{
		Title:           "Export Addons List",
		DefaultFilename: fmt.Sprintf("mundus-addons.%s", format),
		Filters: []runtime.FileFilter{
			{
				DisplayName: exporter.DisplayName(),
				Pattern:     exporter.Extension(),
			},
		},
	}
	
	savePath, err := runtime.SaveFileDialog(a.ctx, opts)
	if err != nil {
		return "", fmt.Errorf("failed to open save dialog: %w", err)
	}
	
	if savePath == "" {
		return "", nil // User cancelled
	}

	data, err := exporter.Export(addons)
	if err != nil {
		return "", fmt.Errorf("failed to export addons: %w", err)
	}

	err = os.WriteFile(savePath, data, 0644)
	if err != nil {
		return "", fmt.Errorf("failed to write export file: %w", err)
	}

	return savePath, nil
}

// ImportAddons prompts the user to select an export file and automatically installs the addons.
// Returns the number of addons successfully queued for installation.
func (a *App) ImportAddons() (int, error) {
	opts := runtime.OpenDialogOptions{
		Title: "Import Addons",
		Filters: []runtime.FileFilter{
			{
				DisplayName: "Addon Export Files (*.json, *.csv)",
				Pattern:     "*.json;*.csv",
			},
		},
	}

	filePath, err := runtime.OpenFileDialog(a.ctx, opts)
	if err != nil {
		return 0, fmt.Errorf("failed to open file dialog: %w", err)
	}

	if filePath == "" {
		return 0, nil // User cancelled
	}

	importaddonPkg, err := importaddon.GetImporter(filePath)
	if err != nil {
		return 0, err
	}

	data, err := os.ReadFile(filePath)
	if err != nil {
		return 0, fmt.Errorf("failed to read import file: %w", err)
	}

	addons, err := importaddonPkg.Import(data)
	if err != nil {
		return 0, fmt.Errorf("failed to parse import file: %w", err)
	}

	queuedCount := 0
	for i, addon := range addons {
		runtime.EventsEmit(a.ctx, "unmanaged_scan_progress", fmt.Sprintf("[%d/%d] Importing %s...", i+1, len(addons), addon.Metadata.Name))

		if addon.Metadata.ID != "" {
			a.QueueDownload(addon.Metadata.ID)
			queuedCount++
			continue
		}

		// Fallback to fuzzy search if no ID is present
		if addon.Metadata.Name == "" {
			continue
		}

		res, err := a.SearchDependency(addon.Metadata.Name)
		if err != nil || res == nil || len(res.Results) == 0 {
			continue
		}

		// Only auto-install if there's exactly 1 match (or if a best match is strongly identified? Let's stick to exactly 1 match as per DependencyResolver logic)
		if len(res.Results) == 1 {
			a.QueueDownload(res.Results[0].UIID)
			queuedCount++
		}
	}

	runtime.EventsEmit(a.ctx, "unmanaged_scan_complete", queuedCount)
	return queuedCount, nil
}

// ResolveConflict manually links an addon after user selected the correct match.
func (a *App) ResolveConflict(folderName string, matchedID string) error {
	err := a.LinkUnmanagedAddon(folderName, matchedID)
	if err == nil {
		runtime.EventsEmit(a.ctx, "update-check-finished") // triggers a frontend refresh
	}
	return err
}

// RelinkAllAddons removes mundus.json from all managed addons.
func (a *App) RelinkAllAddons() error {
	installed, err := a.ListInstalledAddons()
	if err != nil {
		return err
	}

	for _, addon := range installed {
		metaPath := filepath.Join(addon.InstalledPath, "mundus.json")
		err := os.Remove(metaPath)
		if err != nil && !os.IsNotExist(err) {
			fmt.Printf("Error removing %s: %v\n", metaPath, err)
		}
	}

	return nil
}

// RemoveAddon uninstalls an addon by ID.
func (a *App) RemoveAddon(id string, removeSavedVars bool) error {
	return a.addonm.Remove(id, removeSavedVars)
}

// RemoveAddons uninstalls multiple addons by ID or FolderName.
func (a *App) RemoveAddons(ids []string, removeSavedVars bool) error {
	for _, id := range ids {
		if err := a.addonm.Remove(id, removeSavedVars); err != nil {
			return fmt.Errorf("failed to remove %s: %w", id, err)
		}
	}
	return nil
}

// GetDependencyGraph returns the dependency tree and orphaned libraries.
func (a *App) GetDependencyGraph() (domain.DependencyGraph, error) {
	return a.addonm.GetDependencyGraph()
}

// ReinstallAddon uninstalls then reinstalls an addon by ID.
func (a *App) ReinstallAddon(id string, removeSavedVars bool) error {
	err := a.addonm.Remove(id, removeSavedVars)
	if err != nil && !os.IsNotExist(err) {
		return fmt.Errorf("failed to remove existing addon: %w", err)
	}
	_, err = a.addonm.Install(id)
	return err
}

// OpenLocalFolder opens the addon's installation directory in the OS file explorer.
func (a *App) OpenLocalFolder(folderName string) error {
	cfg, err := a.storer.GetConfig()
	if err != nil {
		return err
	}
	addonDir := filepath.Join(cfg.AddonPath, folderName)

	return browser.OpenFile(addonDir)
}

// QueueUpdateCheck adds a task to the queue to check all addons for updates sequentially.
// It emits "update-found" events to the frontend when an update is discovered.
func (a *App) QueueUpdateCheck() error {
	a.queuem.Add(queue.TypeUpdateCheck, "Checking for Updates", func(ctx context.Context, setName func(string), progress func(string)) error {
		installed, err := a.ListInstalledAddons()
		if err != nil {
			return err
		}

		cfg, _ := a.storer.GetConfig()
		concurrency := cfg.QueueConcurrentUpdateChecks
		if concurrency <= 0 {
			concurrency = 3
		}
		delayMs := cfg.QueueUpdateCheckDelayMs
		if delayMs <= 0 {
			delayMs = 1000
		}

		ignoredMap := make(map[string]bool)
		for _, inst := range installed {
			if inst.Metadata.Ignored {
				ignoredMap[inst.Metadata.ID] = true
			}
		}

		var updatesFound int32
		var checkedCount int32
		totalToCheck := 0
		
		var toCheck []manager.Addon
		for _, addon := range installed {
			if addon.Status == "Unmanaged" || addon.Metadata.ID == "" || ignoredMap[addon.Metadata.ID] {
				continue
			}
			toCheck = append(toCheck, addon)
		}
		totalToCheck = len(toCheck)

		addonChan := make(chan manager.Addon, len(toCheck))
		for _, addon := range toCheck {
			addonChan <- addon
		}
		close(addonChan)

		numWorkers := concurrency
		if numWorkers > len(toCheck) {
			numWorkers = len(toCheck)
		}

		var wg sync.WaitGroup
		for w := 0; w < numWorkers; w++ {
			wg.Add(1)
			go func() {
				defer wg.Done()
				for addon := range addonChan {
					select {
					case <-ctx.Done():
						return
					default:
					}
					
					update, err := a.addonm.CheckUpdateForAddon(addon)
					curr := atomic.AddInt32(&checkedCount, 1)
					
					statusMsg := ""
					if err != nil {
						statusMsg = fmt.Sprintf(" (Error: %v)", err)
					} else if update != nil {
						atomic.AddInt32(&updatesFound, 1)
						runtime.EventsEmit(a.ctx, "update-found", update)
						statusMsg = " (Update available!)"
					}

					progress(fmt.Sprintf("[%d/%d] Checked %s%s", curr, totalToCheck, addon.Metadata.Name, statusMsg))

					if curr < int32(totalToCheck) {
						time.Sleep(time.Duration(delayMs) * time.Millisecond)
					}
				}
			}()
		}

		wg.Wait()

		// Update timestamp in config
		if cfg, err := a.storer.GetConfig(); err == nil {
			cfg.LastUpdateCheck = time.Now().Format(time.RFC3339)
			a.storer.SaveConfig(cfg)
		}

		runtime.EventsEmit(a.ctx, "update-check-finished")
		progress(fmt.Sprintf("Finished. Found %d updates.", updatesFound))
		return nil
	})
	return nil
}

// IgnoreUpdate sets the ignored flag for an addon.
func (a *App) IgnoreUpdate(id string, ignore bool) error {
	addons, err := a.ListInstalledAddons()
	if err != nil {
		return err
	}
	for _, addon := range addons {
		if addon.Metadata.ID == id {
			addon.Metadata.Ignored = ignore
			return a.storer.UpdateAddonMetadata(addon)
		}
	}
	return fmt.Errorf("addon with id %s not found", id)
}

// UpdateAllAddons queues downloads for all available updates.
func (a *App) UpdateAllAddons(ids []string) error {
	for _, id := range ids {
		if id != "" {
			a.QueueDownload(id)
		}
	}
	return nil
}

// CancelTask cancels a queued or running task by ID.
func (a *App) CancelTask(id string) error {
	return a.queuem.CancelTask(id)
}

// QueueDownload adds a download task to the background queue.
func (a *App) QueueDownload(id string) error {
	a.queuem.Add(queue.TypeDownload, fmt.Sprintf("Download ID: %s", id), func(ctx context.Context, setName func(string), progress func(string)) error {
		select {
		case <-ctx.Done():
			return fmt.Errorf("cancelled")
		default:
		}
		
		progress("Starting download...")
		meta, err := a.addonm.Install(id)
		if meta != nil && meta.Name != "" {
			setName("Downloading: " + meta.Name)
		}
		return err
	})
	return nil
}

// QueueAutoLink adds an auto-link batch task to the background queue.
func (a *App) QueueAutoLink() error {
	a.queuem.Add(queue.TypeAutoLink, "Auto-Link Unmanaged", func(ctx context.Context, setName func(string), progress func(string)) error {
		progress("Starting batch link...")
		count, err := a.autoLinkUnmanaged(ctx, progress)
		if err != nil {
			return err
		}
		progress(fmt.Sprintf("Successfully linked %d addons", count))
		return nil
	})
	return nil
}
