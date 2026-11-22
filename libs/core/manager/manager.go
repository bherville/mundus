package manager

import (
	"archive/zip"
	"bytes"
	"context"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/esoparse"
	"gitlab.com/bherville/mundus/libs/core/logger"
	"gitlab.com/bherville/mundus/libs/core/profile"
	"gitlab.com/bherville/mundus/libs/core/provider"
	"gitlab.com/bherville/mundus/libs/core/search"
	"gitlab.com/bherville/mundus/libs/core/store"
	"gitlab.com/bherville/mundus/libs/core/tags"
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

func (m *AddonManager) getDefaultProvider() domain.ProviderID {
	if m.storer == nil {
		return domain.ProviderESOUI
	}
	cfg, err := m.storer.GetConfig()
	if err != nil || cfg.ActiveBackend == "" {
		return domain.ProviderESOUI
	}
	return domain.ProviderID(cfg.ActiveBackend)
}

// GetProviders returns list of available sub-providers with the default set from config.
func (m *AddonManager) GetProviders() []domain.ProviderInfo {
	if m.provider == nil {
		return nil
	}
	providers := m.provider.GetProviders()
	defaultProvider := m.getDefaultProvider()
	for i := range providers {
		if providers[i].ID == defaultProvider {
			providers[i].IsDefault = true
		} else {
			providers[i].IsDefault = false
		}
	}
	return providers
}

// Install downloads and installs an addon by ID.
func (m *AddonManager) Install(id string) (*domain.AddonMetadata, error) {
	logger.Infof("Installing addon %s", id)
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

	logger.Infof("Successfully installed addon %s", id)

	if addons, err := m.ListInstalled(); err == nil {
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
	logger.Infof("Uninstalling addon %s (removeSavedVars: %v)", id, removeSavedVars)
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

// Search queries the provider for addons matching a query string.
func (m *AddonManager) Search(query string, provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	if provider.ID == "" {
		provider.ID = m.getDefaultProvider()
	}
	return m.provider.Search(query, provider)
}

// GetCategories returns all available categories from the provider.
func (m *AddonManager) GetCategories(provider domain.ProviderInfo) ([]domain.Category, error) {
	if provider.ID == "" {
		provider.ID = m.getDefaultProvider()
	}
	return m.provider.GetCategories(provider)
}

// GetCatalog returns all available addons from the provider's catalog.
func (m *AddonManager) GetCatalog(provider domain.ProviderInfo) ([]domain.AddonMetadata, error) {
	if provider.ID == "" {
		provider.ID = m.getDefaultProvider()
	}
	return m.provider.GetCatalog(provider)
}

// GetAddonScopes returns all discovered accounts and character scopes merged with custom accounts and visibility flags.
func (m *AddonManager) GetAddonScopes() (domain.AddonScopes, error) {
	if m.storer == nil {
		return domain.AddonScopes{}, nil
	}
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return domain.AddonScopes{}, err
	}
	discovered, err := profile.DiscoverScopes(cfg.AddonPath, cfg.SavedVariablesPath)
	if err != nil {
		return domain.AddonScopes{}, err
	}
	return profile.MergeScopes(discovered, cfg.CustomAccounts, cfg.HiddenScopes), nil
}

// GetAccountScopesConfig returns the configured custom accounts and hidden scopes.
func (m *AddonManager) GetAccountScopesConfig() ([]domain.AccountScope, []string, error) {
	if m.storer == nil {
		return nil, nil, nil
	}
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, nil, err
	}
	return cfg.CustomAccounts, cfg.HiddenScopes, nil
}

// SaveAccountScopes persists user-defined custom accounts and hidden scopes in config.
func (m *AddonManager) SaveAccountScopes(customAccounts []domain.AccountScope, hiddenScopes []string) error {
	if m.storer == nil {
		return fmt.Errorf("storer not initialized")
	}
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return err
	}
	cleanedHidden := make([]string, 0, len(hiddenScopes))
	seenHidden := make(map[string]bool)
	for _, h := range hiddenScopes {
		trimmed := strings.TrimSpace(h)
		if trimmed == "" {
			continue
		}
		norm := strings.ToLower(trimmed)
		if !seenHidden[norm] {
			seenHidden[norm] = true
			cleanedHidden = append(cleanedHidden, trimmed)
		}
	}
	cfg.CustomAccounts = customAccounts
	cfg.HiddenScopes = cleanedHidden
	return m.storer.SaveConfig(cfg)
}

// SetScopeHidden marks an account or character scope as hidden (inactive) or visible (active).
func (m *AddonManager) SetScopeHidden(scopeKey string, hidden bool) error {
	if m.storer == nil {
		return fmt.Errorf("storer not initialized")
	}
	pm := profile.NewManager(m.storer)
	return pm.SetScopeHidden(scopeKey, hidden)
}

// GetProfileLinks returns character-to-profile link mappings.
func (m *AddonManager) GetProfileLinks() (map[string]string, error) {
	if m.storer == nil {
		return make(map[string]string), nil
	}
	pm := profile.NewManager(m.storer)
	return pm.GetProfileLinks()
}

// LinkCharacterToProfile links a character to a profile and immediately syncs the loadout.
func (m *AddonManager) LinkCharacterToProfile(charKey string, profileID string) error {
	if m.storer == nil {
		return fmt.Errorf("storer not initialized")
	}
	pm := profile.NewManager(m.storer)
	err := pm.LinkCharacterToProfile(charKey, profileID)
	if err == nil {
		m.emit("addon-state-changed", nil)
	}
	return err
}

// UnlinkCharacter removes a character's link to any profile.
func (m *AddonManager) UnlinkCharacter(charKey string) error {
	if m.storer == nil {
		return fmt.Errorf("storer not initialized")
	}
	pm := profile.NewManager(m.storer)
	err := pm.UnlinkCharacter(charKey)
	if err == nil {
		m.emit("addon-state-changed", nil)
	}
	return err
}

// SetProfileLinkedCharacters sets all characters linked to a profile.
func (m *AddonManager) SetProfileLinkedCharacters(profileID string, charKeys []string) error {
	if m.storer == nil {
		return fmt.Errorf("storer not initialized")
	}
	pm := profile.NewManager(m.storer)
	err := pm.SetProfileLinkedCharacters(profileID, charKeys)
	if err == nil {
		m.emit("addon-state-changed", nil)
	}
	return err
}

// CopyScopeSettings duplicates addon enabled/disabled states from sourceScope to targetScope.
func (m *AddonManager) CopyScopeSettings(sourceScope string, targetScope string, syncCharacters bool) error {
	if m.storer == nil {
		return fmt.Errorf("storer not initialized")
	}
	pm := profile.NewManager(m.storer)
	err := pm.CopyScopeSettings(sourceScope, targetScope, syncCharacters)
	if err == nil {
		m.emit("addon-state-changed", nil)
	}
	return err
}

// ListInstalled returns all locally installed addons for the global scope.
func (m *AddonManager) ListInstalled() ([]domain.Addon, error) {
	return m.ListInstalledForScope("")
}

// ListInstalledForScope returns locally installed addons with enabled state resolved for the given scope.
func (m *AddonManager) ListInstalledForScope(scope string) ([]domain.Addon, error) {
	addons, err := m.storer.ListInstalled()
	if err != nil {
		return nil, err
	}

	cfg, err := m.storer.GetConfig()
	if strings.HasPrefix(scope, "profile:") {
		pm := profile.NewManager(m.storer)
		pID := strings.TrimPrefix(scope, "profile:")
		enabledMap, pErr := pm.GetProfileAddonMap(pID)
		if pErr == nil {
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
	} else if err == nil && cfg.AddonPath != "" {
		settingsPath := filepath.Join(filepath.Dir(cfg.AddonPath), "AddOnSettings.txt")

		var accountChars []string
		if strings.HasPrefix(scope, "account:") {
			scopes, _ := m.GetAddonScopes()
			accountChars = profile.GetActiveAccountCharacterKeys(scopes, scope)
		}

		enabledMap, parseErr := profile.ParseAddOnSettingsScoped(settingsPath, scope, accountChars)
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

	// Map category IDs to Titles
	if m.provider != nil {
		if cats, err := m.provider.GetCategories(domain.ProviderInfo{}); err == nil {
			catMap := make(map[string]string)
			for _, cat := range cats {
				catMap[cat.ID] = cat.Name
			}
			for i := range addons {
				if name, ok := catMap[addons[i].Metadata.Category]; ok {
					addons[i].Metadata.Category = name
				}
			}
		}
	}

	// Attach source-derived tags and user-assigned tags
	for i := range addons {
		folderName := filepath.Base(addons[i].InstalledPath)
		addons[i].SourceTags = tags.ComputeAddonSourceTags(
			addons[i].Metadata.Category,
			addons[i].IsLibrary,
			addons[i].Metadata.Tags,
		)
		if err == nil && len(cfg.AddonTags) > 0 {
			if rawUser := lookupAddonTags(cfg.AddonTags, folderName); len(rawUser) > 0 {
				addons[i].Tags = tags.NormalizeTagsLossy(rawUser)
			}
		}
	}

	return addons, nil
}

// AddonTagUpdateResult summarizes an addon tag mutation and any profile addon tag rules impacted by the change.
type AddonTagUpdateResult struct {
	AddonFolder      string   `json:"addon_folder"`
	Tags             []string `json:"tags"`
	SourceTags       []string `json:"source_tags,omitempty"`
	AffectedProfiles []string `json:"affected_profiles,omitempty"`
	SyncedProfiles   []string `json:"synced_profiles,omitempty"`
}

func lookupAddonTags(m map[string][]string, folderName string) []string {
	if len(m) == 0 {
		return nil
	}
	if direct, ok := m[folderName]; ok {
		return direct
	}
	for k, v := range m {
		if strings.EqualFold(k, folderName) {
			return v
		}
	}
	return nil
}

// SetAddonTags validates, normalizes, and persists user-assigned tags for an installed addon
// (matched by folder name, metadata ID, or display name). When syncAffectedProfiles is true,
// any profile whose AddonTagRules match the old or new tags is synced to its linked characters.
func (m *AddonManager) SetAddonTags(addonKeyOrFolder string, rawTags []string, syncAffectedProfiles bool) (AddonTagUpdateResult, error) {
	normalized, err := tags.NormalizeTags(rawTags)
	if err != nil {
		return AddonTagUpdateResult{}, err
	}

	installed, err := m.ListInstalled()
	if err != nil {
		return AddonTagUpdateResult{}, err
	}

	needle := strings.TrimSpace(addonKeyOrFolder)
	var target *domain.Addon
	var targetFolder string
	for i := range installed {
		fn := filepath.Base(installed[i].InstalledPath)
		if strings.EqualFold(fn, needle) ||
			(installed[i].Metadata.ID != "" && strings.EqualFold(installed[i].Metadata.ID, needle)) {
			target = &installed[i]
			targetFolder = fn
			break
		}
	}
	if target == nil {
		for i := range installed {
			if strings.EqualFold(installed[i].Metadata.Name, needle) {
				target = &installed[i]
				targetFolder = filepath.Base(installed[i].InstalledPath)
				break
			}
		}
	}
	if target == nil || targetFolder == "" {
		return AddonTagUpdateResult{}, fmt.Errorf("installed addon %q not found", addonKeyOrFolder)
	}

	cfg, err := m.storer.GetConfig()
	if err != nil {
		return AddonTagUpdateResult{}, err
	}
	if cfg.AddonTags == nil {
		cfg.AddonTags = make(map[string][]string)
	}

	oldEffective := tags.MergeTags(target.SourceTags, target.Tags)

	for k := range cfg.AddonTags {
		if strings.EqualFold(k, targetFolder) && k != targetFolder {
			delete(cfg.AddonTags, k)
		}
	}
	if len(normalized) == 0 {
		delete(cfg.AddonTags, targetFolder)
	} else {
		cfg.AddonTags[targetFolder] = normalized
	}

	if err := m.storer.SaveConfig(cfg); err != nil {
		return AddonTagUpdateResult{}, err
	}

	newEffective := tags.MergeTags(target.SourceTags, normalized)

	res := AddonTagUpdateResult{
		AddonFolder: targetFolder,
		Tags:        normalized,
		SourceTags:  target.SourceTags,
	}

	pm := profile.NewManager(m.storer)
	if profiles, pErr := pm.ListProfiles(); pErr == nil {
		for _, p := range profiles {
			if len(p.AddonTagRules) == 0 {
				continue
			}
			impacted := false
			for _, rule := range p.AddonTagRules {
				if tags.MatchesTagRule(oldEffective, rule.Tags, rule.MatchMode) ||
					tags.MatchesTagRule(newEffective, rule.Tags, rule.MatchMode) {
					impacted = true
					break
				}
			}
			if impacted {
				res.AffectedProfiles = append(res.AffectedProfiles, p.ID)
				if syncAffectedProfiles {
					if syncErr := pm.SyncProfileToLinkedCharacters(p.ID); syncErr == nil {
						res.SyncedProfiles = append(res.SyncedProfiles, p.ID)
					}
				}
			}
		}
	}

	return res, nil
}

// ListAllAddonTags returns sorted unique canonical user+source tags across all installed addons.
func (m *AddonManager) ListAllAddonTags() ([]string, error) {
	installed, err := m.ListInstalled()
	if err != nil {
		return nil, err
	}
	var groups [][]string
	for _, a := range installed {
		if len(a.Tags) > 0 {
			groups = append(groups, a.Tags)
		}
		if len(a.SourceTags) > 0 {
			groups = append(groups, a.SourceTags)
		}
	}
	merged := tags.MergeTags(groups...)
	if merged == nil {
		return []string{}, nil
	}
	return merged, nil
}

// SetAddonsEnabledByTagForScope bulk enables or disables all installed addons matching rawTag
// (either user-assigned or source-derived) for the target scope, returning affected addon folder names.
func (m *AddonManager) SetAddonsEnabledByTagForScope(rawTag string, enabled bool, scope string, syncCharacters bool) ([]string, error) {
	normTag, err := tags.NormalizeTag(rawTag)
	if err != nil {
		return nil, err
	}

	installed, err := m.ListInstalledForScope(scope)
	if err != nil {
		return nil, err
	}

	var matchedFolders []string
	for _, a := range installed {
		eff := tags.MergeTags(a.SourceTags, a.Tags)
		if !tags.MatchesTagRule(eff, []string{normTag}, tags.MatchModeAll) {
			continue
		}
		folder := filepath.Base(a.InstalledPath)
		if folder == "" || folder == "." {
			continue
		}
		if err := m.SetAddonEnabledForScope(folder, enabled, scope, syncCharacters); err != nil {
			return matchedFolders, err
		}
		matchedFolders = append(matchedFolders, folder)
	}

	return matchedFolders, nil
}

// SearchInstalled filters installed addons using structured tag queries and fuzzy matching.
func (m *AddonManager) SearchInstalled(query string) ([]domain.Addon, error) {
	installed, err := m.ListInstalled()
	if err != nil {
		return nil, err
	}

	trimmed := strings.TrimSpace(query)
	if trimmed == "" {
		return installed, nil
	}

	searchCtx := search.SearchContext{}
	if graph, err := m.GetDependencyGraph(); err == nil {
		searchCtx.DependencyGraph = &graph
	}
	if cfg, err := m.storer.GetConfig(); err == nil {
		searchCtx.FollowedAuthors = cfg.FollowedAuthors
	}

	return search.FilterAndRankInstalled(installed, query, searchCtx), nil
}

// GetDependents returns a list of installed addons that depend on the specified library name.
func (m *AddonManager) GetDependents(libraryName string) ([]domain.Addon, error) {
	installed, err := m.ListInstalled()
	if err != nil {
		return nil, err
	}

	var dependents []domain.Addon
	searchName := strings.ToLower(libraryName)
	for _, addon := range installed {
		for _, dep := range addon.Metadata.Dependencies {
			if strings.Contains(strings.ToLower(dep), searchName) {
				dependents = append(dependents, addon)
				break
			}
		}
	}

	return dependents, nil
}

// SetAddonEnabled updates the enabled state of an addon in AddOnSettings.txt globally.
func (m *AddonManager) SetAddonEnabled(folderName string, enabled bool) error {
	return m.SetAddonEnabledForScope(folderName, enabled, "", true)
}

// SetAddonEnabledForScope updates the enabled state of an addon in AddOnSettings.txt for the given scope.
func (m *AddonManager) SetAddonEnabledForScope(folderName string, enabled bool, scope string, syncCharacters bool) error {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return fmt.Errorf("failed to get config: %w", err)
	}
	if cfg.AddonPath == "" {
		return fmt.Errorf("addon path not configured")
	}

	// Resolve folderName if an ID or display name was passed
	installedList, _ := m.storer.ListInstalled()
	targetFolder := folderName
	var targetAddon *domain.Addon
	for i, a := range installedList {
		base := filepath.Base(a.InstalledPath)
		if strings.EqualFold(base, folderName) || a.Metadata.ID == folderName || strings.EqualFold(a.Metadata.Name, folderName) {
			targetFolder = base
			targetAddon = &installedList[i]
			break
		}
	}

	// If modifying a profile scope directly
	if strings.HasPrefix(scope, "profile:") {
		pID := strings.TrimPrefix(scope, "profile:")
		pm := profile.NewManager(m.storer)
		if pErr := pm.SetProfileAddonEnabled(pID, targetFolder, enabled); pErr != nil {
			return pErr
		}
		if targetAddon != nil {
			targetAddon.IsEnabled = enabled
			m.emit("addon-state-changed", *targetAddon)
		}
		m.emit("queue-task-finished", nil)
		return nil
	}

	var accountChars []string
	if strings.HasPrefix(scope, "account:") {
		scopes, _ := m.GetAddonScopes()
		accountChars = profile.GetActiveAccountCharacterKeys(scopes, scope)
	}

	settingsPath := filepath.Join(filepath.Dir(cfg.AddonPath), "AddOnSettings.txt")
	err = profile.SetAddonEnabledInSettingsScoped(settingsPath, targetFolder, enabled, profile.ScopeOptions{
		Scope:          scope,
		SyncCharacters: syncCharacters,
		AccountChars:   accountChars,
	})
	if err != nil {
		return fmt.Errorf("failed to modify AddOnSettings.txt: %w", err)
	}

	// If this character is linked to a profile, update the profile and all co-linked characters
	if cfg.ProfileLinks != nil {
		if linkedPID, ok := cfg.ProfileLinks[scope]; ok && linkedPID != "" {
			pm := profile.NewManager(m.storer)
			_ = pm.SetProfileAddonEnabled(linkedPID, targetFolder, enabled)
		}
	}

	if targetAddon != nil {
		targetAddon.IsEnabled = enabled
		m.emit("addon-state-changed", *targetAddon)
	}

	// Emit event to trigger UI refresh (the app will reload the installed addons list)
	m.emit("queue-task-finished", nil)
	return nil
}

// GetDependencyGraph returns a dependency tree containing node relationships and orphaned libraries.
func (m *AddonManager) GetDependencyGraph() (domain.DependencyGraph, error) {
	logger.Info("Rebuilding dependency graph")
	installed, err := m.storer.ListInstalled()
	if err != nil {
		return domain.DependencyGraph{}, err
	}

	graph := domain.DependencyGraph{
		Nodes:   make(map[string]domain.DependencyNode),
		Orphans: make([]domain.Addon, 0),
	}

	// Initialize nodes mapped by folder name, and build a lookup of installed
	// folders keyed by their normalized name so that dependencies declared with
	// an API-version suffix (e.g. "LibMediaProvider-1.0") still resolve to the
	// actual folder ("LibMediaProvider").
	normalizedToFolder := make(map[string]string)
	for _, addon := range installed {
		folderName := filepath.Base(addon.InstalledPath)
		graph.Nodes[folderName] = domain.DependencyNode{
			Addon:          addon,
			DependentDirs:  []string{},
			DependencyDirs: addon.Metadata.Dependencies,
		}
		normalizedToFolder[strings.ToLower(domain.NormalizeDependencyName(folderName))] = folderName
	}

	// Calculate dependents
	for folderName, node := range graph.Nodes {
		for _, dep := range node.DependencyDirs {
			// Try an exact folder match first, then fall back to matching on the
			// normalized (API-version stripped) name.
			depFolder := dep
			if _, ok := graph.Nodes[depFolder]; !ok {
				if resolved, ok := normalizedToFolder[strings.ToLower(domain.NormalizeDependencyName(dep))]; ok {
					depFolder = resolved
				}
			}
			if depNode, ok := graph.Nodes[depFolder]; ok {
				depNode.DependentDirs = append(depNode.DependentDirs, folderName)
				graph.Nodes[depFolder] = depNode
			}
		}
	}

	// Identify orphans
	for folderName, node := range graph.Nodes {
		if isLibraryNode(folderName, node.Addon.Metadata.Category) && len(node.DependentDirs) == 0 {
			graph.Orphans = append(graph.Orphans, node.Addon)
		}
	}

	return graph, nil
}

// isLibraryNode checks if an addon qualifies as a library based on its folder name or category.
func isLibraryNode(folderName string, category string) bool {
	if len(folderName) >= 3 && strings.EqualFold(folderName[:3], "lib") {
		return true
	}
	if category != "" {
		cat := strings.ToLower(category)
		if cat == "library" || cat == "libraries" || strings.Contains(cat, "librar") {
			return true
		}
	}
	return false
}

// GetOrphanCandidates simulates the removal of the given addon IDs and returns any libraries
// in their dependency tree that would have zero remaining dependents if those addons are uninstalled.
func (m *AddonManager) GetOrphanCandidates(addonIDs []string) ([]domain.Addon, error) {
	graph, err := m.GetDependencyGraph()
	if err != nil {
		return nil, err
	}

	normalizedToFolder := make(map[string]string)
	for folderName := range graph.Nodes {
		normalizedToFolder[strings.ToLower(domain.NormalizeDependencyName(folderName))] = folderName
	}

	resolveFolder := func(name string) string {
		if _, ok := graph.Nodes[name]; ok {
			return name
		}
		if f, ok := normalizedToFolder[strings.ToLower(domain.NormalizeDependencyName(name))]; ok {
			return f
		}
		return name
	}

	// 1. Identify target folders for the uninstalled addons
	targetFolders := make(map[string]bool)
	for _, id := range addonIDs {
		matched := false
		for folder, node := range graph.Nodes {
			if (node.Addon.Metadata.ID != "" && node.Addon.Metadata.ID == id) || strings.EqualFold(folder, id) {
				targetFolders[folder] = true
				matched = true
				break
			}
		}
		if !matched {
			if _, ok := graph.Nodes[id]; ok {
				targetFolders[id] = true
			}
		}
	}

	if len(targetFolders) == 0 {
		return nil, nil
	}

	// 2. Discover all library candidates reachable from targetFolders
	candidates := make(map[string]bool)
	var candidateList []string
	queue := make([]string, 0, len(targetFolders))
	for f := range targetFolders {
		queue = append(queue, f)
	}

	for len(queue) > 0 {
		curr := queue[0]
		queue = queue[1:]

		node, ok := graph.Nodes[curr]
		if !ok {
			continue
		}

		for _, dep := range node.DependencyDirs {
			depFolder := resolveFolder(dep)
			depNode, ok := graph.Nodes[depFolder]
			if !ok {
				continue
			}

			// Don't include the target addons themselves as candidate library orphans
			if targetFolders[depFolder] {
				continue
			}

			// Only consider library addons
			if !isLibraryNode(depFolder, depNode.Addon.Metadata.Category) {
				continue
			}

			if !candidates[depFolder] {
				candidates[depFolder] = true
				candidateList = append(candidateList, depFolder)
				queue = append(queue, depFolder)
			}
		}
	}

	if len(candidates) == 0 {
		return nil, nil
	}

	// 3. Determine which candidates are "alive" (have dependents outside targetFolders and candidates)
	alive := make(map[string]bool)
	aliveQueue := make([]string, 0)

	for c := range candidates {
		cNode := graph.Nodes[c]
		for _, dep := range cNode.DependentDirs {
			// If a dependent is not in targetFolders and not in candidates, it is an active addon staying installed
			if !targetFolders[dep] && !candidates[dep] {
				alive[c] = true
				aliveQueue = append(aliveQueue, c)
				break
			}
		}
	}

	// 4. Propagate "aliveness": if C is alive, all its dependencies are also alive
	for len(aliveQueue) > 0 {
		curr := aliveQueue[0]
		aliveQueue = aliveQueue[1:]

		node := graph.Nodes[curr]
		for _, dep := range node.DependencyDirs {
			depFolder := resolveFolder(dep)
			if candidates[depFolder] && !alive[depFolder] {
				alive[depFolder] = true
				aliveQueue = append(aliveQueue, depFolder)
			}
		}
	}

	// 5. Any candidate that is not alive is an orphaned library candidate!
	var orphans []domain.Addon
	for _, c := range candidateList {
		if !alive[c] {
			orphans = append(orphans, graph.Nodes[c].Addon)
		}
	}

	return orphans, nil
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

// UpdateAllMetadata updates the metadata of all managed addons from the catalog.
func (m *AddonManager) UpdateAllMetadata(ctx context.Context, progress func(string)) (int, error) {
	logger.Info("Updating metadata for all managed addons")
	progress("Listing installed addons...")

	installed, err := m.storer.ListInstalled()
	if err != nil {
		return 0, fmt.Errorf("failed to list installed addons: %w", err)
	}

	var managed []domain.Addon
	for _, addon := range installed {
		if addon.Metadata.ID != "" {
			managed = append(managed, addon)
		}
	}

	total := len(managed)
	progress(fmt.Sprintf("Found %d managed addons to update", total))

	updatedCount := 0
	for i, addon := range managed {
		select {
		case <-ctx.Done():
			progress("Update metadata cancelled")
			return updatedCount, ctx.Err()
		default:
		}

		progress(fmt.Sprintf("[%d/%d] Updating %s...", i+1, total, addon.Metadata.Name))

		newMeta, err := m.provider.GetAddon(addon.Metadata.ID)
		if err != nil {
			logger.Warnf("Failed to fetch metadata for addon %s (%s): %v", addon.Metadata.Name, addon.Metadata.ID, err)
			progress(fmt.Sprintf("Warning: Failed to fetch metadata for %s: %v", addon.Metadata.Name, err))
			continue
		}

		// Keep the existing dependencies list as provider.GetAddon doesn't parse it from the zip
		newMeta.Dependencies = addon.Metadata.Dependencies
		if addon.Metadata.InstallDate != 0 {
			newMeta.InstallDate = addon.Metadata.InstallDate
		} else {
			inferredDate := int64(0)
			if info, err := os.Stat(addon.InstalledPath); err == nil {
				inferredDate = info.ModTime().UnixMilli()
			}
			if inferredDate == 0 {
				inferredDate = time.Now().UnixMilli()
			}
			newMeta.InstallDate = inferredDate
		}

		addon.Metadata = newMeta
		if err := m.storer.UpdateAddonMetadata(addon); err != nil {
			logger.Warnf("Failed to save metadata for addon %s (%s): %v", addon.Metadata.Name, addon.Metadata.ID, err)
			progress(fmt.Sprintf("Warning: Failed to save metadata for %s: %v", addon.Metadata.Name, err))
			continue
		}
		updatedCount++
	}

	progress(fmt.Sprintf("Finished: Successfully updated %d of %d addons", updatedCount, total))
	logger.Infof("Successfully updated metadata for %d addons", updatedCount)
	return updatedCount, nil
}

// CheckUpdateForAddon checks a single addon for an update using the provider.
func (m *AddonManager) CheckUpdateForAddon(local domain.Addon) (*domain.AddonMetadata, error) {
	return m.provider.CheckUpdate(local)
}

// GetChangeLog fetches the changelog text for a specific addon by ID.
func (m *AddonManager) GetChangeLog(id string) (string, error) {
	return m.provider.GetChangeLog(id)
}

// AnalyzeLoadImpact calculates heuristic load metrics for all installed addons.
func (m *AddonManager) AnalyzeLoadImpact() (map[string]domain.LoadMetrics, error) {
	installed, err := m.storer.ListInstalled()
	if err != nil {
		return nil, err
	}

	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, err
	}

	svPath := cfg.SavedVariablesPath
	if svPath == "" && cfg.AddonPath != "" {
		svPath = filepath.Join(filepath.Dir(cfg.AddonPath), "SavedVariables")
	}

	profilerData := make(map[string]int64)
	if svPath != "" {
		if pData, err := esoparse.ParseProfilerSavedVars(svPath); err == nil {
			profilerData = pData
		}
	}

	results := make(map[string]domain.LoadMetrics)

	for _, addon := range installed {
		folderName := filepath.Base(addon.InstalledPath)
		metrics := domain.LoadMetrics{}

		// 1. Walk the addon directory
		filepath.Walk(addon.InstalledPath, func(path string, info os.FileInfo, err error) error {
			if err != nil || info.IsDir() {
				return nil
			}
			metrics.FolderSizeBytes += info.Size()
			if filepath.Ext(path) == ".lua" {
				metrics.LuaFileCount++
			}
			return nil
		})

		// 2. Check SavedVariables file size
		if svPath != "" {
			svFilePath := filepath.Join(svPath, folderName+".lua")
			if info, err := os.Stat(svFilePath); err == nil {
				metrics.SVSizeBytes = info.Size()
			}
		}

		// 3. Compute score
		svKB := float64(metrics.SVSizeBytes) / 1024.0
		folderMB := float64(metrics.FolderSizeBytes) / (1024.0 * 1024.0)
		score := (svKB * 0.5) + (float64(metrics.LuaFileCount) * 0.3) + (folderMB * 0.2)
		metrics.ImpactScore = int(score)

		// 4. Determine Level
		if metrics.ImpactScore > 500 {
			metrics.ImpactLevel = "Very High"
		} else if metrics.ImpactScore > 100 {
			metrics.ImpactLevel = "High"
		} else if metrics.ImpactScore > 20 {
			metrics.ImpactLevel = "Medium"
		} else {
			metrics.ImpactLevel = "Low"
		}

		// 5. Add measured load time if available
		if ms, ok := profilerData[folderName]; ok {
			metrics.MeasuredLoadMs = &ms
		} else if ms, ok := profilerData[addon.Metadata.Name]; ok {
			// Some addons might load under their display name depending on ESO internals
			metrics.MeasuredLoadMs = &ms
		}

		results[folderName] = metrics
	}

	return results, nil
}

// GetAddonDependencies downloads the zip for the given addon ID, parses the manifest file(s)
// inside it, and returns the list of depends-on addon names, excluding those that are
// bundled in the same zip file.
func (m *AddonManager) GetAddonDependencies(id string) ([]string, error) {
	// If the provider already has the metadata and can supply pre-parsed dependencies, return them
	if meta, err := m.provider.GetAddon(id); err == nil && (len(meta.Dependencies) > 0 || len(meta.StructuredDeps) > 0) {
		return meta.Dependencies, nil
	}

	archiveBytes, err := m.provider.Download(id)
	if err != nil {
		return nil, fmt.Errorf("failed to download addon archive: %w", err)
	}

	reader := bytes.NewReader(archiveBytes)
	zr, err := zip.NewReader(reader, int64(len(archiveBytes)))
	if err != nil {
		return nil, fmt.Errorf("failed to read zip archive: %w", err)
	}

	// Find all bundled addon directories in the zip based on where manifest files are located.
	// This also normalizes backslashes to support Windows-created ZIPs.
	bundledDirs := make(map[string]struct{})
	for _, file := range zr.File {
		normalizedName := strings.ReplaceAll(file.Name, "\\", "/")
		nameLower := strings.ToLower(normalizedName)
		if file.FileInfo().IsDir() {
			continue
		}
		if !strings.HasSuffix(nameLower, ".txt") && !strings.HasSuffix(nameLower, ".addon") {
			continue
		}

		dir := filepath.Dir(normalizedName)
		if dir == "." || dir == "/" {
			base := filepath.Base(normalizedName)
			ext := filepath.Ext(base)
			addonName := strings.TrimSuffix(base, ext)
			bundledDirs[strings.ToLower(addonName)] = struct{}{}
			bundledDirs[strings.ToLower(domain.NormalizeDependencyName(addonName))] = struct{}{}
			continue
		}

		folderName := filepath.Base(dir)
		if folderName != "" && folderName != "." && folderName != "/" {
			bundledDirs[strings.ToLower(folderName)] = struct{}{}
			bundledDirs[strings.ToLower(domain.NormalizeDependencyName(folderName))] = struct{}{}
		}
	}

	var allDeps []string
	depSeen := make(map[string]bool)

	// Read all manifest files (.txt or .addon)
	for _, file := range zr.File {
		normalizedName := strings.ReplaceAll(file.Name, "\\", "/")
		nameLower := strings.ToLower(normalizedName)
		if file.FileInfo().IsDir() {
			continue
		}
		if !strings.HasSuffix(nameLower, ".txt") && !strings.HasSuffix(nameLower, ".addon") {
			continue
		}

		rc, err := file.Open()
		if err != nil {
			continue
		}
		manifest, err := store.ParseManifestFromReader(rc)
		rc.Close()
		if err != nil {
			continue
		}

		// If it has DependsOn, parse it
		if manifest.DependsOn != "" {
			for _, dep := range store.ParseDependsOnField(manifest.DependsOn) {
				depLower := strings.ToLower(dep)
				depNorm := strings.ToLower(domain.NormalizeDependencyName(dep))

				// Check if this dependency is bundled in the same zip
				_, isBundledRaw := bundledDirs[depLower]
				_, isBundledNorm := bundledDirs[depNorm]
				if isBundledRaw || isBundledNorm {
					continue
				}

				if !depSeen[depLower] {
					depSeen[depLower] = true
					allDeps = append(allDeps, dep)
				}
			}
		}
	}

	return allDeps, nil
}

// GetAddonDetails fetches the addon metadata and parses its ZIP to get its dependencies.
func (m *AddonManager) GetAddonDetails(id string) (*domain.AddonMetadata, error) {
	metadata, err := m.provider.GetAddon(id)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch addon metadata: %w", err)
	}

	if len(metadata.Dependencies) > 0 || len(metadata.StructuredDeps) > 0 {
		return &metadata, nil
	}

	deps, err := m.GetAddonDependencies(id)
	if err != nil {
		return nil, err
	}

	metadata.Dependencies = deps
	return &metadata, nil
}

// GetErrorLogs parses the !MundusReporter.lua saved variables and returns recorded errors.
func (m *AddonManager) GetErrorLogs() ([]domain.ErrorLogEntry, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, err
	}
	svPath := cfg.SavedVariablesPath
	if svPath == "" && cfg.AddonPath != "" {
		svPath = filepath.Join(filepath.Dir(cfg.AddonPath), "SavedVariables")
	}
	if svPath == "" {
		return nil, fmt.Errorf("saved variables path not configured")
	}
	return ParseReporterSavedVars(svPath)
}

// GetHookCollisions parses the !MundusInspector.lua saved variables and returns recorded hooks.
func (m *AddonManager) GetHookCollisions() ([]domain.HookCollision, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, err
	}
	svPath := cfg.SavedVariablesPath
	if svPath == "" && cfg.AddonPath != "" {
		svPath = filepath.Join(filepath.Dir(cfg.AddonPath), "SavedVariables")
	}
	if svPath == "" {
		return nil, fmt.Errorf("saved variables path not configured")
	}
	return ParseInspectorSavedVars(svPath)
}

// FollowAuthor adds an author to followed authors list, automatically scanning for matching names on other providers.
func (m *AddonManager) FollowAuthor(providerName string, authorName string) error {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return err
	}

	// Check if already followed
	for _, fa := range cfg.FollowedAuthors {
		if strings.EqualFold(fa.Provider, providerName) && strings.EqualFold(fa.Name, authorName) {
			return nil
		}
	}

	cfg.FollowedAuthors = append(cfg.FollowedAuthors, domain.FollowedAuthor{
		Provider: providerName,
		Name:     authorName,
	})

	// Save immediately
	if err := m.storer.SaveConfig(cfg); err != nil {
		return err
	}

	// Trigger async cross-provider check to auto-link
	go m.AutoLinkAuthor(authorName)

	return nil
}

// UnfollowAuthor removes an author and their linked counterparts from followed list.
func (m *AddonManager) UnfollowAuthor(providerName string, authorName string) error {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return err
	}

	// Identify any linked identities
	var linked []domain.FollowedAuthor
	for _, link := range cfg.AuthorLinks {
		matches := false
		for _, auth := range link.Authors {
			if strings.EqualFold(auth.Provider, providerName) && strings.EqualFold(auth.Name, authorName) {
				matches = true
				break
			}
		}
		if matches {
			linked = link.Authors
			break
		}
	}

	// If not linked, at least remove the target
	if len(linked) == 0 {
		linked = []domain.FollowedAuthor{{Provider: providerName, Name: authorName}}
	}

	// Remove all matching/linked authors
	var nextFollowed []domain.FollowedAuthor
	for _, fa := range cfg.FollowedAuthors {
		keep := true
		for _, la := range linked {
			if strings.EqualFold(fa.Provider, la.Provider) && strings.EqualFold(fa.Name, la.Name) {
				keep = false
				break
			}
		}
		if keep {
			nextFollowed = append(nextFollowed, fa)
		}
	}
	cfg.FollowedAuthors = nextFollowed

	return m.storer.SaveConfig(cfg)
}

// GetFollowedAuthors retrieves the list of followed authors.
func (m *AddonManager) GetFollowedAuthors() ([]domain.FollowedAuthor, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, err
	}
	if cfg.FollowedAuthors == nil {
		return []domain.FollowedAuthor{}, nil
	}
	return cfg.FollowedAuthors, nil
}

// AutoLinkAuthor scans other providers for matching author names and links them.
func (m *AddonManager) AutoLinkAuthor(authorName string) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return
	}

	providers := m.GetProviders()
	var found []domain.FollowedAuthor

	for _, p := range providers {
		catalog, err := m.GetCatalog(p)
		if err != nil {
			continue
		}
		hasAuthor := false
		actualName := authorName
		for _, addon := range catalog {
			if strings.EqualFold(addon.Author, authorName) {
				hasAuthor = true
				actualName = addon.Author // capture actual case
				break
			}
		}
		if hasAuthor {
			found = append(found, domain.FollowedAuthor{
				Provider: string(p.ID),
				Name:     actualName,
			})
		}
	}

	if len(found) > 1 {
		// Check if already linked
		alreadyLinked := false
		for _, link := range cfg.AuthorLinks {
			matchCount := 0
			for _, la := range link.Authors {
				for _, fa := range found {
					if strings.EqualFold(la.Provider, fa.Provider) && strings.EqualFold(la.Name, fa.Name) {
						matchCount++
					}
				}
			}
			if matchCount == len(found) {
				alreadyLinked = true
				break
			}
		}

		if !alreadyLinked {
			// Add link
			cfg.AuthorLinks = append(cfg.AuthorLinks, domain.AuthorLink{
				ID:      strings.ToLower(authorName),
				Alias:   authorName,
				Authors: found,
			})
			_ = m.storer.SaveConfig(cfg)
		}
	}
}

// GetAuthorAddons retrieves all addons for a given author name, combining linked providers if available.
func (m *AddonManager) GetAuthorAddons(providerName string, authorName string) ([]domain.AddonMetadata, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, err
	}

	// 1. Identify any linked identities
	var targets []domain.FollowedAuthor
	for _, link := range cfg.AuthorLinks {
		matches := false
		for _, auth := range link.Authors {
			if strings.EqualFold(auth.Provider, providerName) && strings.EqualFold(auth.Name, authorName) {
				matches = true
				break
			}
		}
		if matches {
			targets = link.Authors
			break
		}
	}

	// If no links found, scan dynamically (automatic link creation on view)
	if len(targets) == 0 {
		m.AutoLinkAuthor(authorName)
		// re-read config after auto link
		if updatedCfg, err := m.storer.GetConfig(); err == nil {
			for _, link := range updatedCfg.AuthorLinks {
				matches := false
				for _, auth := range link.Authors {
					if strings.EqualFold(auth.Provider, providerName) && strings.EqualFold(auth.Name, authorName) {
						matches = true
						break
					}
				}
				if matches {
					targets = link.Authors
					cfg = updatedCfg
					break
				}
			}
		}
	}

	if len(targets) == 0 {
		targets = []domain.FollowedAuthor{{Provider: providerName, Name: authorName}}
	}

	// 2. Fetch addons from catalog for each target identity
	var results []domain.AddonMetadata
	seenAddonIDs := make(map[string]bool)

	for _, target := range targets {
		pInfo := domain.ProviderInfo{
			ID: domain.ProviderID(target.Provider),
		}
		catalog, err := m.GetCatalog(pInfo)
		if err != nil {
			continue
		}
		for _, addon := range catalog {
			if strings.EqualFold(addon.Author, target.Name) {
				// Avoid duplicates
				if !seenAddonIDs[addon.ID] {
					seenAddonIDs[addon.ID] = true
					results = append(results, addon)
				}
			}
		}
	}

	// 3. Fallback: if no addons were found (e.g. author publishes on another provider or default provider was empty/mismatched),
	// search across all registered providers.
	if len(results) == 0 {
		for _, p := range m.GetProviders() {
			if strings.EqualFold(string(p.ID), providerName) {
				continue // already searched
			}
			catalog, err := m.GetCatalog(p)
			if err != nil {
				continue
			}
			for _, addon := range catalog {
				if strings.EqualFold(addon.Author, authorName) {
					if !seenAddonIDs[addon.ID] {
						seenAddonIDs[addon.ID] = true
						results = append(results, addon)
					}
				}
			}
		}
	}

	return results, nil
}

// LinkAuthors manually links different author identities together.
func (m *AddonManager) LinkAuthors(alias string, authors []domain.FollowedAuthor) error {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return err
	}

	// Create unique ID
	id := strings.ToLower(alias)

	// Remove any existing links for these exact authors
	var nextLinks []domain.AuthorLink
	for _, link := range cfg.AuthorLinks {
		keep := true
		for _, la := range link.Authors {
			for _, na := range authors {
				if strings.EqualFold(la.Provider, na.Provider) && strings.EqualFold(la.Name, na.Name) {
					keep = false
					break
				}
			}
			if !keep {
				break
			}
		}
		if keep {
			nextLinks = append(nextLinks, link)
		}
	}

	nextLinks = append(nextLinks, domain.AuthorLink{
		ID:      id,
		Alias:   alias,
		Authors: authors,
	})
	cfg.AuthorLinks = nextLinks

	return m.storer.SaveConfig(cfg)
}
