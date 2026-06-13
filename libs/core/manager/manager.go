package manager

import (
	"fmt"
	"os"
	"path/filepath"

	"github.com/mundus-app/mundus/libs/core/domain"
	"github.com/mundus-app/mundus/libs/core/provider"
	"github.com/mundus-app/mundus/libs/core/store"
)

// AddonManager is the single public API for addon operations.
// It orchestrates between a provider and a local store.
type AddonManager struct {
	provider provider.AddonProvider
	storer   store.LocalStorer
}

// New creates a new AddonManager instance.
func New(p provider.AddonProvider, s store.LocalStorer) *AddonManager {
	return &AddonManager{
		provider: p,
		storer:   s,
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
	return m.storer.Remove(id)
}

// Search returns addons matching a query string.
func (m *AddonManager) Search(query string) ([]domain.AddonMetadata, error) {
	return m.provider.Search(query)
}

// ListInstalled returns all locally installed addons.
func (m *AddonManager) ListInstalled() ([]domain.Addon, error) {
	return m.storer.ListInstalled()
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
