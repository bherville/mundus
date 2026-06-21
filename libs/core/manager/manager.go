package manager

import (
	"fmt"
	"os"
	"path/filepath"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/profile"
	"gitlab.com/bherville/mundus/libs/core/provider"
	"gitlab.com/bherville/mundus/libs/core/store"
)

// AddonManager is the single public API for addon operations.
// It orchestrates between a provider and a local store.
type AddonManager struct {
	provider      provider.AddonProvider
	storer        store.LocalStorer
	eventCallback func(eventName string, data interface{})
}

// New creates a new AddonManager instance.
func New(p provider.AddonProvider, s store.LocalStorer) *AddonManager {
	return &AddonManager{
		provider: p,
		storer:   s,
	}
}

// SetEventCallback registers a callback for manager events.
func (m *AddonManager) SetEventCallback(cb func(eventName string, data interface{})) {
	m.eventCallback = cb
}

// emit triggers the event callback if it is set.
func (m *AddonManager) emit(eventName string, data interface{}) {
	if m.eventCallback != nil {
		m.eventCallback(eventName, data)
	}
}

// Install downloads and installs an addon by ID.
func (m *AddonManager) Install(id string) (*domain.AddonMetadata, error) {
	// Fetch addon metadata from provider
	metadata, err := m.provider.GetAddon(id)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch addon metadata: %w", err)
	}

	// Download the addon archive
	archiveBytes, err := m.provider.Download(id)
	if err != nil {
		return nil, fmt.Errorf("failed to download addon: %w", err)
	}

	// Install to local store — no type conversion needed,
	// both provider and store use domain.AddonMetadata
	if err := m.storer.Install(metadata, archiveBytes); err != nil {
		return nil, fmt.Errorf("failed to install addon: %w", err)
	}

	if addons, err := m.storer.ListInstalled(); err == nil {
		for _, a := range addons {
			if a.Metadata.ID == id {
				m.emit("addon-state-changed", a)
				break
			}
		}
	}

	return &metadata, nil
}

// Remove uninstalls an addon by ID and optionally removes SavedVariables.
func (m *AddonManager) Remove(id string, removeSavedVars bool) error {
	if removeSavedVars {
		cfg, err := m.storer.GetConfig()
		if err == nil {
			svPath := cfg.SavedVariablesPath
			if svPath == "" && cfg.AddonPath != "" {
				svPath = filepath.Join(filepath.Dir(cfg.AddonPath), "SavedVariables")
			}
			if svPath != "" {
				// Remove .lua and .bak files
				os.Remove(filepath.Join(svPath, id+".lua"))
				os.Remove(filepath.Join(svPath, id+".bak"))
			}
		}
	}
	if err := m.storer.Remove(id); err != nil {
		return err
	}

	m.emit("addon-state-changed", domain.Addon{
		Metadata: domain.AddonMetadata{ID: id},
		Status:   "Uninstalled",
	})
	return nil
}

// ClearCache clears the underlying provider cache.
func (m *AddonManager) ClearCache() {
	m.provider.ClearCache()
}

// Search queries the provider for addons. matching a query string.
func (m *AddonManager) Search(query string) ([]domain.AddonMetadata, error) {
	return m.provider.Search(query)
}

// ListInstalled returns all locally installed addons.
func (m *AddonManager) ListInstalled() ([]domain.Addon, error) {
	addons, err := m.storer.ListInstalled()
	if err != nil {
		return nil, err
	}

	cfg, err := m.storer.GetConfig()
	if err == nil && cfg.AddonPath != "" {
		settingsPath := filepath.Join(filepath.Dir(cfg.AddonPath), "AddOnSettings.txt")
		enabledMap, parseErr := profile.ParseAddOnSettings(settingsPath)
		if parseErr == nil {
			for i, addon := range addons {
				folderName := filepath.Base(addon.InstalledPath)
				if enabled, ok := enabledMap[folderName]; ok {
					addons[i].IsEnabled = enabled
				} else {
					addons[i].IsEnabled = true
				}
			}
		} else {
			for i := range addons {
				addons[i].IsEnabled = true
			}
		}
	} else {
		for i := range addons {
			addons[i].IsEnabled = true
		}
	}

	return addons, nil
}

// SetAddonEnabled updates the enabled state of an addon in AddOnSettings.txt.
func (m *AddonManager) SetAddonEnabled(folderName string, enabled bool) error {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return fmt.Errorf("failed to get config: %w", err)
	}
	if cfg.AddonPath == "" {
		return fmt.Errorf("addon path not configured")
	}

	settingsPath := filepath.Join(filepath.Dir(cfg.AddonPath), "AddOnSettings.txt")
	err = profile.SetAddonEnabledInSettings(settingsPath, folderName, enabled)
	if err != nil {
		return fmt.Errorf("failed to modify AddOnSettings.txt: %w", err)
	}
	
	// Emit event to trigger UI refresh (the app will reload the installed addons list)
	m.emit("queue-task-finished", nil)
	return nil
}

// GetDependencyGraph returns a dependency tree containing node relationships and orphaned libraries.
func (m *AddonManager) GetDependencyGraph() (domain.DependencyGraph, error) {
	installed, err := m.storer.ListInstalled()
	if err != nil {
		return domain.DependencyGraph{}, err
	}

	graph := domain.DependencyGraph{
		Nodes:   make(map[string]domain.DependencyNode),
		Orphans: make([]domain.Addon, 0),
	}

	// Initialize nodes mapped by folder name
	for _, addon := range installed {
		folderName := filepath.Base(addon.InstalledPath)
		graph.Nodes[folderName] = domain.DependencyNode{
			Addon:          addon,
			DependentDirs:  []string{},
			DependencyDirs: addon.Metadata.Dependencies,
		}
	}

	// Calculate dependents
	for folderName, node := range graph.Nodes {
		for _, dep := range node.DependencyDirs {
			if depNode, ok := graph.Nodes[dep]; ok {
				depNode.DependentDirs = append(depNode.DependentDirs, folderName)
				graph.Nodes[dep] = depNode
			}
		}
	}

	// Identify orphans
	for folderName, node := range graph.Nodes {
		isLibFolder := false
		if len(folderName) >= 3 {
			// Case-insensitive check for "lib" prefix
			if folderName[:3] == "Lib" || folderName[:3] == "lib" || folderName[:3] == "LIB" {
				isLibFolder = true
			}
		}
		
		// Some addons might just specify "library" in Category
		isLibCategory := false
		if node.Addon.Metadata.Category != "" {
			// Simple check, or could use strings.Contains
			cat := node.Addon.Metadata.Category
			if cat == "Library" || cat == "library" || cat == "Libraries" {
				isLibCategory = true
			}
		}

		if (isLibFolder || isLibCategory) && len(node.DependentDirs) == 0 {
			graph.Orphans = append(graph.Orphans, node.Addon)
		}
	}

	return graph, nil
}

// CheckUpdates returns metadata for any installed addons with newer versions available.
func (m *AddonManager) CheckUpdates(onProgress func(current, total int, name string)) ([]domain.AddonMetadata, error) {
	installed, err := m.storer.ListInstalled()
	if err != nil {
		return nil, err
	}

	// No type conversion needed — store returns domain.Addon,
	// provider accepts domain.Addon
	return m.provider.GetUpdates(installed, onProgress)
}

// CheckUpdateForAddon checks a single addon for an update using the provider.
func (m *AddonManager) CheckUpdateForAddon(local domain.Addon) (*domain.AddonMetadata, error) {
	return m.provider.CheckUpdate(local)
}

// GetChangeLog fetches the changelog text for a specific addon by ID.
func (m *AddonManager) GetChangeLog(id string) (string, error) {
	return m.provider.GetChangeLog(id)
}
