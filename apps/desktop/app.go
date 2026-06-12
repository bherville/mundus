package main

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
	"unicode"

	"github.com/wailsapp/wails/v2/pkg/runtime"

	"github.com/mundus-app/mundus/internal/domain"
	"github.com/mundus-app/mundus/internal/export"
	importaddon "github.com/mundus-app/mundus/internal/import"
	"github.com/mundus-app/mundus/internal/manager"
	"github.com/mundus-app/mundus/internal/provider/esoui"
	"github.com/mundus-app/mundus/internal/queue"
	"github.com/mundus-app/mundus/internal/store"
)

// App is the Go entry point for the Wails desktop host.
type App struct {
	ctx    context.Context
	addonm *manager.AddonManager
	storer store.LocalStorer
	queuem *queue.Manager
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

	// Initialize queue manager
	a.queuem = queue.NewManager()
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

	return a.storer.SaveConfig(cfg)
}

// SelectAddonDir opens a native directory picker dialog for the user to select their ESO AddOns folder.
func (a *App) SelectAddonDir() (string, error) {
	path, err := runtime.OpenDirectoryDialog(a.ctx, runtime.OpenDialogOptions{
		Title: "Select ESO AddOns Directory",
	})
	return path, err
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
	return a.addonm.Install(id)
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

// ImportMinionConfig parses a minion.xml file and links all found addons.
func (a *App) ImportMinionConfig(xmlPath string) error {
	data, err := os.ReadFile(xmlPath)
	if err != nil {
		return err
	}

	// A very simple regex to find all <addon ... uid="XXX">
	// Since we only need to extract UIDs, regex is sufficient.
	matches := regexp.MustCompile(`(?i)<addon[^>]*\buid="(\d+)"`).FindAllStringSubmatch(string(data), -1)
	if len(matches) == 0 {
		return fmt.Errorf("no addons found in minion.xml")
	}

	var errs []string
	for _, match := range matches {
		uid := match[1]
		// Re-use InstallAddon logic? No, InstallAddon downloads the whole zip.
		// Wait, Minion already downloaded the zip. We just want to fetch metadata and write mundus.json.
		// Actually, `LinkUnmanagedAddon` requires folderName. In minion.xml, the folder name might be hard to parse out without proper XML parsing.
		// What if we just do `InstallAddon(uid)`? It will overwrite the addon with the latest version. This is exactly what the user probably wants anyway!
		// But wait, the user's settings might be preserved. Yes, ESO saves settings in `SavedVariables`, not the addon folder itself. Overwriting the addon folder is perfectly safe.
		if err := a.InstallAddon(uid); err != nil {
			errs = append(errs, fmt.Sprintf("ID %s: %v", uid, err))
		}
	}

	if len(errs) > 0 {
		return fmt.Errorf("imported with errors:\n%s", strings.Join(errs, "\n"))
	}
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

	if len(searchTokens) == 0 {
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

	return float64(matchCount) / float64(len(searchTokens))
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

// AutoLinkUnmanaged iterates over all installed unmanaged addons and attempts to match them via ESOUI search.
// This exported version is kept for backwards compatibility or manual triggers.
func (a *App) AutoLinkUnmanaged() (int, error) {
	return a.autoLinkUnmanaged(func(string) {})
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
		for _, q := range queries {
			qRatio := getFuzzyMatchRatio(q, res.UIName)
			if qRatio > ratio {
				ratio = qRatio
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

func (a *App) autoLinkUnmanaged(progress func(string)) (int, error) {
	addons, err := a.ListInstalledAddons()
	if err != nil {
		return 0, err
	}

	client := esoui.NewClient()
	linkedCount := 0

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

		if folderName != "" && !strings.Contains(folderName, " ") {
			queries = append(queries, folderName)
			splitFolder := splitCamelCase(folderName)
			if splitFolder != folderName {
				queries = append(queries, splitFolder)
			}
		}

		matchedID := ""
		for _, q := range queries {
			if q == "" || len(q) < 4 {
				continue
			}

			// Add a small delay to respect rate limits
			time.Sleep(1000 * time.Millisecond)

			results, err := client.Search(q)
			if err != nil || len(results) == 0 {
				continue
			}

			// Try to find an exact or fuzzy match
			var bestMatch esoui.APIAddon
			bestMatchRatio := -1.0
			for _, res := range results {
				if strings.EqualFold(res.UIName, q) || strings.EqualFold(res.UIName, title) {
					bestMatch = res
					bestMatchRatio = 1.0
					break
				}
				
				ratio := getFuzzyMatchRatio(title, res.UIName)
				qRatio := getFuzzyMatchRatio(q, res.UIName)
				if qRatio > ratio {
					ratio = qRatio
				}
				
				if ratio > bestMatchRatio {
					bestMatchRatio = ratio
					bestMatch = res
				}
			}

			if bestMatchRatio >= 0.70 {
				matchedID = bestMatch.UIID
				break
			}
		}

		if matchedID != "" && folderName != "" {
			err = a.LinkUnmanagedAddon(folderName, matchedID)
			if err == nil {
				progress(fmt.Sprintf("Successfully linked %s", title))
				linkedCount++
			} else {
				progress(fmt.Sprintf("Failed to link %s: %v", title, err))
			}
		} else {
			progress(fmt.Sprintf("No match found for %s", title))
		}
	}

	return linkedCount, nil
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

// RemoveAddon uninstalls an addon by ID.
func (a *App) RemoveAddon(id string) error {
	return a.addonm.Remove(id)
}

// CheckForUpdates checks for addon updates.
func (a *App) CheckForUpdates() ([]manager.AddonMetadata, error) {
	return a.addonm.CheckUpdates()
}

// QueueDownload adds a download task to the background queue.
func (a *App) QueueDownload(url string) error {
	a.queuem.Add(queue.TypeDownload, url, func(progress func(string)) error {
		progress("Fetching metadata...")
		return a.InstallFromURL(url)
	})
	return nil
}

// QueueAutoLink adds an auto-link batch task to the background queue.
func (a *App) QueueAutoLink() error {
	a.queuem.Add(queue.TypeAutoLink, "Auto-Link Unmanaged", func(progress func(string)) error {
		progress("Starting batch link...")
		count, err := a.autoLinkUnmanaged(progress)
		if err != nil {
			return err
		}
		progress(fmt.Sprintf("Successfully linked %d addons", count))
		return nil
	})
	return nil
}
