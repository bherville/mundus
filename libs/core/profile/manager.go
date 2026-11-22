package profile

import (
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"github.com/google/uuid"
	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/logger"
	"gitlab.com/bherville/mundus/libs/core/store"
	"gitlab.com/bherville/mundus/libs/core/tags"
)

type AddonTagRule struct {
	ID        string   `json:"id,omitempty"`
	Tags      []string `json:"tags"`
	MatchMode string   `json:"match_mode,omitempty"` // "all" (default) | "any"
	Action    string   `json:"action"`               // "enable" | "disable"
}

type EffectiveCharacterLink struct {
	CharacterKey        string   `json:"character_key"`
	ProfileID           string   `json:"profile_id"`
	ProfileName         string   `json:"profile_name,omitempty"`
	Source              string   `json:"source"` // "manual" | "tag"
	MatchedTags         []string `json:"matched_tags,omitempty"`
	ConflictingProfiles []string `json:"conflicting_profiles,omitempty"`
}

type Profile struct {
	ID                string         `json:"id"`
	Name              string         `json:"name"`
	CreatedAt         time.Time      `json:"created_at"`
	SourceScope       string         `json:"source_scope,omitempty"` // "all", "global", "account:...", "char:..."
	ParentID          string         `json:"parent_id,omitempty"`    // ID of parent profile if this is a sub-profile
	LinkedCharacters  []string       `json:"linked_characters,omitempty"`
	AutoLinkedChars   []string       `json:"auto_linked_characters,omitempty"`
	AutoLinkTags      []string       `json:"auto_link_tags,omitempty"`
	AutoLinkMatchMode string         `json:"auto_link_match_mode,omitempty"` // "all" (default) | "any"
	AddonTagRules     []AddonTagRule `json:"addon_tag_rules,omitempty"`
}

type ProfileAddonDetail struct {
	AddonDir          string   `json:"addon_dir"`
	Enabled           bool     `json:"enabled"`
	Inherited         bool     `json:"inherited"`
	Overridden        bool     `json:"overridden"`
	TagRuleControlled bool     `json:"tag_rule_controlled,omitempty"`
	MatchedRuleAction string   `json:"matched_rule_action,omitempty"`
	MatchedRuleTags   []string `json:"matched_rule_tags,omitempty"`
}

type Manager struct {
	storer store.LocalStorer
}

func NewManager(storer store.LocalStorer) *Manager {
	return &Manager{storer: storer}
}

func (m *Manager) getProfilesDir() (string, error) {
	homeDir, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	dir := filepath.Join(homeDir, ".mundus", "profiles")
	if err := os.MkdirAll(dir, 0755); err != nil {
		return "", err
	}
	return dir, nil
}

func (m *Manager) getManifestPath() (string, error) {
	dir, err := m.getProfilesDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(dir, "profiles.json"), nil
}

func (m *Manager) getTargetFile() (string, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return "", err
	}
	if cfg.AddonPath == "" {
		return "", fmt.Errorf("addon path not configured")
	}
	// The AddonPath is typically .../live/AddOns
	// The settings file is .../live/AddOnSettings.txt
	parentDir := filepath.Dir(cfg.AddonPath)
	return filepath.Join(parentDir, "AddOnSettings.txt"), nil
}

func (m *Manager) loadManifestProfiles() ([]Profile, error) {
	manifestPath, err := m.getManifestPath()
	if err != nil {
		return nil, err
	}

	data, err := os.ReadFile(manifestPath)
	if err != nil {
		if os.IsNotExist(err) {
			return []Profile{}, nil
		}
		return nil, err
	}

	var profiles []Profile
	if err := json.Unmarshal(data, &profiles); err != nil {
		return nil, err
	}
	return profiles, nil
}

func (m *Manager) ListProfiles() ([]Profile, error) {
	profiles, err := m.loadManifestProfiles()
	if err != nil {
		return nil, err
	}

	cfg, cfgErr := m.storer.GetConfig()
	if cfgErr == nil {
		if profChanged, cfgChanged := migrateLegacyAutoSwitchMappingsLocked(profiles, &cfg); profChanged || cfgChanged {
			if profChanged {
				_ = m.saveManifest(profiles)
			}
			if cfgChanged {
				_ = m.storer.SaveConfig(cfg)
			}
		}
	}

	hiddenChars := m.buildHiddenCharacterLookup(cfg)
	effectiveLinks := m.resolveEffectiveLinksWith(profiles, cfg, hiddenChars)

	autoLinkedByProfile := make(map[string][]string)
	for _, link := range effectiveLinks {
		if link.Source == "tag" {
			autoLinkedByProfile[link.ProfileID] = append(autoLinkedByProfile[link.ProfileID], link.CharacterKey)
		}
	}
	for pID := range autoLinkedByProfile {
		sort.Strings(autoLinkedByProfile[pID])
	}

	for i := range profiles {
		pID := profiles[i].ID
		if len(profiles[i].AutoLinkTags) > 0 && profiles[i].AutoLinkMatchMode == "" {
			profiles[i].AutoLinkMatchMode = tags.MatchModeAll
		}
		if cfg.ProfileLinks != nil {
			var linked []string
			for charKey, targetID := range cfg.ProfileLinks {
				if targetID == pID && !m.isCharacterHidden(charKey, cfg, hiddenChars) {
					linked = append(linked, charKey)
				}
			}
			sort.Strings(linked)
			profiles[i].LinkedCharacters = linked
		}
		if autoLinked := autoLinkedByProfile[pID]; len(autoLinked) > 0 {
			profiles[i].AutoLinkedChars = autoLinked
		} else {
			profiles[i].AutoLinkedChars = nil
		}
	}

	return profiles, nil
}

// GetMergedScopes discovers ESO accounts and characters and merges custom accounts and hidden scope flags.
func (m *Manager) GetMergedScopes() (domain.AddonScopes, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return domain.AddonScopes{}, err
	}
	discovered, err := DiscoverScopes(cfg.AddonPath, cfg.SavedVariablesPath)
	if err != nil {
		return domain.AddonScopes{}, err
	}
	return MergeScopes(discovered, cfg.CustomAccounts, cfg.HiddenScopes), nil
}

// SetScopeHidden marks an account or character scope as hidden (inactive) or visible (active) in config.
func (m *Manager) SetScopeHidden(scopeKey string, hidden bool) error {
	trimmed := strings.TrimSpace(scopeKey)
	if trimmed == "" {
		return fmt.Errorf("scope key cannot be empty")
	}

	cfg, err := m.storer.GetConfig()
	if err != nil {
		return err
	}

	var updated []string
	alreadyPresent := false
	stripped := strings.TrimPrefix(strings.TrimPrefix(trimmed, "char:"), "account:")
	for _, existing := range cfg.HiddenScopes {
		exTrimmed := strings.TrimSpace(existing)
		exStripped := strings.TrimPrefix(strings.TrimPrefix(exTrimmed, "char:"), "account:")
		matches := strings.EqualFold(exTrimmed, trimmed) || (!hidden && strings.EqualFold(exStripped, stripped))
		if matches {
			if hidden && !alreadyPresent {
				updated = append(updated, existing)
				alreadyPresent = true
			}
			continue
		}
		updated = append(updated, existing)
	}

	if hidden && !alreadyPresent {
		updated = append(updated, trimmed)
	}

	cfg.HiddenScopes = updated
	return m.storer.SaveConfig(cfg)
}

func (m *Manager) buildHiddenCharacterLookup(cfg store.Config) map[string]bool {
	hiddenChars := make(map[string]bool)
	if len(cfg.HiddenScopes) == 0 {
		return hiddenChars
	}
	discovered, err := DiscoverScopes(cfg.AddonPath, cfg.SavedVariablesPath)
	if err == nil {
		merged := MergeScopes(discovered, cfg.CustomAccounts, cfg.HiddenScopes)
		for _, c := range merged.Characters {
			if c.IsHidden {
				hiddenChars[strings.ToLower(c.Key)] = true
			}
		}
	}
	return hiddenChars
}

func (m *Manager) isCharacterHidden(charKey string, cfg store.Config, hiddenChars map[string]bool) bool {
	if len(cfg.HiddenScopes) == 0 {
		return false
	}
	if hiddenChars[strings.ToLower(charKey)] {
		return true
	}
	return IsScopeHidden(charKey, "", cfg.HiddenScopes)
}

func (m *Manager) SaveProfile(name string) error {
	return m.SaveProfileWithScope(name, "")
}

func (m *Manager) SaveProfileWithScope(name string, scope string) error {
	logger.Infof("Saving new profile: %s (scope: %s)", name, scope)
	targetFile, err := m.getTargetFile()
	if err != nil {
		return err
	}

	id := uuid.New().String()
	profilesDir, err := m.getProfilesDir()
	if err != nil {
		return err
	}
	destPath := filepath.Join(profilesDir, id+".txt")

	// If scope is an existing profile, copy its loadout directly
	if strings.HasPrefix(scope, "profile:") {
		srcID := strings.TrimPrefix(scope, "profile:")
		srcPath := filepath.Join(profilesDir, srcID+".txt")
		if _, statErr := os.Stat(srcPath); os.IsNotExist(statErr) {
			return fmt.Errorf("source profile not found: %s", srcID)
		}
		if err := copyFile(srcPath, destPath); err != nil {
			return fmt.Errorf("failed to copy source profile loadout: %w", err)
		}
	} else if scope == "" || scope == "all" {
		// If scope is empty or "all", copy whole AddOnSettings.txt if it exists
		if _, statErr := os.Stat(targetFile); os.IsNotExist(statErr) {
			// Generate standard initial file from scratch
			initialContent := "#Version 101038\n#AddOnsEnabled 1\n#Default\n"
			if writeErr := os.WriteFile(destPath, []byte(initialContent), 0644); writeErr != nil {
				return writeErr
			}
		} else {
			if err := copyFile(targetFile, destPath); err != nil {
				return fmt.Errorf("failed to copy settings file: %w", err)
			}
		}
	} else {
		// Scoped capture: parse effective map for that scope and save as a clean loadout
		var accountChars []string
		if strings.HasPrefix(scope, "account:") {
			scopes, _ := m.GetMergedScopes()
			accountChars = GetActiveAccountCharacterKeys(scopes, scope)
		}

		enabledMap, parseErr := ParseAddOnSettingsScoped(targetFile, scope, accountChars)
		if parseErr != nil {
			return parseErr
		}

		var sb strings.Builder
		sb.WriteString("#Version 101038\n#AddOnsEnabled 1\n#Default\n")
		for addon, en := range enabledMap {
			val := "0"
			if en {
				val = "1"
			}
			sb.WriteString(fmt.Sprintf("%s %s\n", addon, val))
		}
		if writeErr := os.WriteFile(destPath, []byte(sb.String()), 0644); writeErr != nil {
			return writeErr
		}
	}

	logger.Debugf("Saved profile file to %s", destPath)

	profiles, err := m.loadManifestProfiles()
	if err != nil {
		return err
	}

	profiles = append(profiles, Profile{
		ID:          id,
		Name:        name,
		CreatedAt:   time.Now(),
		SourceScope: scope,
	})

	return m.saveManifest(profiles)
}

func (m *Manager) ApplyProfile(id string) error {
	return m.ApplyProfileWithScope(id, "", false)
}

func (m *Manager) ApplyProfileWithScope(id string, targetScope string, syncCharacters bool) error {
	logger.Infof("Applying profile ID: %s (targetScope: %s, syncCharacters: %v)", id, targetScope, syncCharacters)
	profilesDir, err := m.getProfilesDir()
	if err != nil {
		return err
	}

	sourcePath := filepath.Join(profilesDir, id+".txt")
	if _, err := os.Stat(sourcePath); os.IsNotExist(err) {
		return fmt.Errorf("profile data not found")
	}

	targetFile, err := m.getTargetFile()
	if err != nil {
		return err
	}

	sourceMap, err := m.GetProfileAddonMap(id)
	if err != nil {
		return fmt.Errorf("failed to get profile loadout: %w", err)
	}

	// If targetScope is empty or "all", apply whole file
	if targetScope == "" || targetScope == "all" {
		profiles, _ := m.loadManifestProfiles()
		var current *Profile
		for i := range profiles {
			if profiles[i].ID == id {
				current = &profiles[i]
				break
			}
		}
		if current == nil || (current.ParentID == "" && len(current.AddonTagRules) == 0) {
			if err := copyFile(sourcePath, targetFile); err != nil {
				return fmt.Errorf("failed to apply profile: %w", err)
			}
			return nil
		}

		var sb strings.Builder
		sb.WriteString("#Version 101038\n#AddOnsEnabled 1\n#Default\n")
		for addon, en := range sourceMap {
			val := "0"
			if en {
				val = "1"
			}
			sb.WriteString(fmt.Sprintf("%s %s\n", addon, val))
		}
		return os.WriteFile(targetFile, []byte(sb.String()), 0644)
	}

	var accountChars []string
	if strings.HasPrefix(targetScope, "account:") {
		scopes, _ := m.GetMergedScopes()
		accountChars = GetActiveAccountCharacterKeys(scopes, targetScope)
	}

	for addon, enabled := range sourceMap {
		_ = SetAddonEnabledInSettingsScoped(targetFile, addon, enabled, ScopeOptions{
			Scope:          targetScope,
			SyncCharacters: syncCharacters,
			AccountChars:   accountChars,
		})
	}

	logger.Debugf("Successfully applied profile %s to %s", id, targetFile)
	return nil
}

func (m *Manager) DeleteProfile(id string) error {
	profiles, err := m.loadManifestProfiles()
	if err != nil {
		return err
	}

	profilesDir, err := m.getProfilesDir()
	if err != nil {
		return err
	}

	var updated []Profile
	for _, p := range profiles {
		if p.ID == id {
			continue
		}
		if p.ParentID == id {
			// Convert child to standalone profile with effective loadout saved
			effectiveMap, mapErr := m.GetProfileAddonMap(p.ID)
			if mapErr == nil {
				childPath := filepath.Join(profilesDir, p.ID+".txt")
				var sb strings.Builder
				sb.WriteString("#Version 101038\n#AddOnsEnabled 1\n#Default\n")
				for addon, en := range effectiveMap {
					val := "0"
					if en {
						val = "1"
					}
					sb.WriteString(fmt.Sprintf("%s %s\n", addon, val))
				}
				_ = os.WriteFile(childPath, []byte(sb.String()), 0644)
			}
			p.ParentID = ""
			p.SourceScope = "converted_standalone"
		}
		updated = append(updated, p)
	}

	if err := m.saveManifest(updated); err != nil {
		return err
	}

	sourcePath := filepath.Join(profilesDir, id+".txt")
	os.Remove(sourcePath)

	// Clean up any links and character auto-switch mappings pointing to id
	cfg, err := m.storer.GetConfig()
	if err == nil {
		modified := false
		if cfg.ProfileLinks != nil {
			for k, v := range cfg.ProfileLinks {
				if v == id {
					delete(cfg.ProfileLinks, k)
					modified = true
				}
			}
		}
		if cfg.CharacterAutoSwitch.Mappings != nil {
			for k, v := range cfg.CharacterAutoSwitch.Mappings {
				if v == id {
					delete(cfg.CharacterAutoSwitch.Mappings, k)
					modified = true
				}
			}
		}
		if modified {
			_ = m.storer.SaveConfig(cfg)
		}
	}

	return nil
}

// GetProfileAddonMap returns the map of addon folder names to enabled status for a given profile.
func (m *Manager) GetProfileAddonMap(id string) (map[string]bool, error) {
	profilesDir, err := m.getProfilesDir()
	if err != nil {
		return nil, err
	}
	sourcePath := filepath.Join(profilesDir, id+".txt")
	if _, err := os.Stat(sourcePath); os.IsNotExist(err) {
		return nil, fmt.Errorf("profile data not found")
	}

	profiles, err := m.loadManifestProfiles()
	if err != nil {
		return nil, err
	}
	var current *Profile
	for i := range profiles {
		if profiles[i].ID == id {
			current = &profiles[i]
			break
		}
	}

	var result map[string]bool
	if current != nil && current.ParentID != "" {
		parentMap, err := m.GetProfileAddonMap(current.ParentID)
		if err != nil {
			logger.Warnf("Failed to load parent profile addon map for %s: %v", current.ParentID, err)
			parentMap = make(map[string]bool)
		}
		childOverrides, err := ParseAddOnSettings(sourcePath)
		if err != nil {
			return nil, err
		}
		result = make(map[string]bool, len(parentMap)+len(childOverrides))
		for k, v := range parentMap {
			result[k] = v
		}
		for k, v := range childOverrides {
			result[k] = v
		}
	} else {
		parsed, err := ParseAddOnSettings(sourcePath)
		if err != nil {
			return nil, err
		}
		result = parsed
	}

	if current != nil && len(current.AddonTagRules) > 0 {
		installed, _ := m.storer.ListInstalled()
		cfg, _ := m.storer.GetConfig()
		m.applyAddonTagRulesToMap(result, current.AddonTagRules, installed, cfg.AddonTags)
	}

	return result, nil
}

// SetProfileAddonEnabled updates an addon's state in a profile loadout and syncs to linked characters.
func (m *Manager) SetProfileAddonEnabled(id string, addonDir string, enabled bool) error {
	profilesDir, err := m.getProfilesDir()
	if err != nil {
		return err
	}
	sourcePath := filepath.Join(profilesDir, id+".txt")
	if _, err := os.Stat(sourcePath); os.IsNotExist(err) {
		return fmt.Errorf("profile data not found")
	}
	err = SetAddonEnabledInSettings(sourcePath, addonDir, enabled)
	if err != nil {
		return err
	}
	return m.SyncProfileToLinkedCharacters(id)
}

// GetProfileLinks returns the character-to-profile link mappings.
func (m *Manager) GetProfileLinks() (map[string]string, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, err
	}
	if cfg.ProfileLinks == nil {
		return make(map[string]string), nil
	}
	return cfg.ProfileLinks, nil
}

// DuplicateProfile creates a new profile with the exact loadout of sourceID and the given newName.
func (m *Manager) DuplicateProfile(sourceID string, newName string) (Profile, error) {
	trimmed := strings.TrimSpace(newName)
	if trimmed == "" {
		return Profile{}, fmt.Errorf("profile name cannot be empty")
	}

	profiles, err := m.loadManifestProfiles()
	if err != nil {
		return Profile{}, err
	}

	var source *Profile
	for i := range profiles {
		if profiles[i].ID == sourceID {
			source = &profiles[i]
			break
		}
	}
	if source == nil {
		return Profile{}, fmt.Errorf("source profile not found: %s", sourceID)
	}

	profilesDir, err := m.getProfilesDir()
	if err != nil {
		return Profile{}, err
	}
	sourcePath := filepath.Join(profilesDir, sourceID+".txt")
	if _, statErr := os.Stat(sourcePath); os.IsNotExist(statErr) {
		return Profile{}, fmt.Errorf("source profile data not found")
	}

	newID := uuid.New().String()
	destPath := filepath.Join(profilesDir, newID+".txt")
	if err := copyFile(sourcePath, destPath); err != nil {
		return Profile{}, fmt.Errorf("failed to copy profile loadout: %w", err)
	}

	var copiedRules []AddonTagRule
	if len(source.AddonTagRules) > 0 {
		copiedRules = make([]AddonTagRule, len(source.AddonTagRules))
		for i, r := range source.AddonTagRules {
			copiedRules[i] = AddonTagRule{
				ID:        r.ID,
				Tags:      append([]string(nil), r.Tags...),
				MatchMode: r.MatchMode,
				Action:    r.Action,
			}
		}
	}

	newProfile := Profile{
		ID:            newID,
		Name:          trimmed,
		CreatedAt:     time.Now(),
		ParentID:      source.ParentID,
		SourceScope:   source.SourceScope,
		AddonTagRules: copiedRules,
	}

	updated := append(profiles, newProfile)
	if err := m.saveManifest(updated); err != nil {
		_ = os.Remove(destPath)
		return Profile{}, err
	}

	logger.Infof("Successfully duplicated profile %s to %s (%s)", sourceID, newID, trimmed)
	return newProfile, nil
}

// CreateSubProfile creates a new sub-profile extending parentID.
func (m *Manager) CreateSubProfile(parentID string, name string) (Profile, error) {
	trimmed := strings.TrimSpace(name)
	if trimmed == "" {
		return Profile{}, fmt.Errorf("profile name cannot be empty")
	}

	profiles, err := m.loadManifestProfiles()
	if err != nil {
		return Profile{}, err
	}

	var parent *Profile
	for i := range profiles {
		if profiles[i].ID == parentID {
			parent = &profiles[i]
			break
		}
	}
	if parent == nil {
		return Profile{}, fmt.Errorf("parent profile not found: %s", parentID)
	}

	if parent.ParentID != "" {
		return Profile{}, fmt.Errorf("cannot create a sub-profile of another sub-profile")
	}

	id := uuid.New().String()
	profilesDir, err := m.getProfilesDir()
	if err != nil {
		return Profile{}, err
	}
	destPath := filepath.Join(profilesDir, id+".txt")

	// Sub-profile starts with empty overrides under #Default
	initialContent := "#Version 101038\n#AddOnsEnabled 1\n#Default\n"
	if writeErr := os.WriteFile(destPath, []byte(initialContent), 0644); writeErr != nil {
		return Profile{}, writeErr
	}

	subProfile := Profile{
		ID:          id,
		Name:        trimmed,
		CreatedAt:   time.Now(),
		ParentID:    parentID,
		SourceScope: fmt.Sprintf("parent:%s", parentID),
	}

	updated := append(profiles, subProfile)
	if err := m.saveManifest(updated); err != nil {
		_ = os.Remove(destPath)
		return Profile{}, err
	}

	logger.Infof("Created sub-profile %s (%s) extending %s (%s)", id, trimmed, parent.ID, parent.Name)
	return subProfile, nil
}

// GetProfileAddonDetails returns detailed addon states (inherited vs overridden) for a profile.
func (m *Manager) GetProfileAddonDetails(id string) ([]ProfileAddonDetail, error) {
	profilesDir, err := m.getProfilesDir()
	if err != nil {
		return nil, err
	}
	sourcePath := filepath.Join(profilesDir, id+".txt")
	if _, err := os.Stat(sourcePath); os.IsNotExist(err) {
		return nil, fmt.Errorf("profile data not found")
	}

	profiles, err := m.loadManifestProfiles()
	if err != nil {
		return nil, err
	}
	var current *Profile
	for i := range profiles {
		if profiles[i].ID == id {
			current = &profiles[i]
			break
		}
	}

	childOverrides, err := ParseAddOnSettings(sourcePath)
	if err != nil {
		return nil, err
	}

	var details []ProfileAddonDetail
	if current != nil && current.ParentID != "" {
		parentMap, _ := m.GetProfileAddonMap(current.ParentID)
		if parentMap == nil {
			parentMap = make(map[string]bool)
		}

		allKeys := make(map[string]bool)
		for k := range parentMap {
			allKeys[k] = true
		}
		for k := range childOverrides {
			allKeys[k] = true
		}

		details = make([]ProfileAddonDetail, 0, len(allKeys))
		for k := range allKeys {
			childVal, isOverridden := childOverrides[k]
			parentVal, inParent := parentMap[k]

			if isOverridden {
				details = append(details, ProfileAddonDetail{
					AddonDir:   k,
					Enabled:    childVal,
					Inherited:  inParent,
					Overridden: true,
				})
			} else {
				details = append(details, ProfileAddonDetail{
					AddonDir:   k,
					Enabled:    parentVal,
					Inherited:  true,
					Overridden: false,
				})
			}
		}
	} else {
		details = make([]ProfileAddonDetail, 0, len(childOverrides))
		for k, v := range childOverrides {
			details = append(details, ProfileAddonDetail{
				AddonDir:   k,
				Enabled:    v,
				Inherited:  false,
				Overridden: false,
			})
		}
	}

	if current != nil && len(current.AddonTagRules) > 0 {
		installed, _ := m.storer.ListInstalled()
		cfg, _ := m.storer.GetConfig()
		details = m.applyAddonTagRulesToDetails(details, current.AddonTagRules, installed, cfg.AddonTags)
	}

	return details, nil
}

// ResetProfileAddonOverride removes an explicit addon override from a sub-profile, restoring inheritance.
func (m *Manager) ResetProfileAddonOverride(id string, addonDir string) error {
	profilesDir, err := m.getProfilesDir()
	if err != nil {
		return err
	}
	sourcePath := filepath.Join(profilesDir, id+".txt")
	if _, err := os.Stat(sourcePath); os.IsNotExist(err) {
		return fmt.Errorf("profile data not found")
	}

	if err := RemoveAddonFromSettings(sourcePath, addonDir); err != nil {
		return err
	}

	return m.SyncProfileToLinkedCharacters(id)
}

// RenameProfile updates the name of an existing profile.
func (m *Manager) RenameProfile(id string, newName string) error {
	trimmed := strings.TrimSpace(newName)
	if trimmed == "" {
		return fmt.Errorf("profile name cannot be empty")
	}

	profiles, err := m.loadManifestProfiles()
	if err != nil {
		return err
	}

	found := false
	for i := range profiles {
		if profiles[i].ID == id {
			profiles[i].Name = trimmed
			found = true
			break
		}
	}
	if !found {
		return fmt.Errorf("profile not found: %s", id)
	}

	return m.saveManifest(profiles)
}

// LinkCharacterToProfile links a character to a profile and immediately syncs the profile to it.
func (m *Manager) LinkCharacterToProfile(charKey string, profileID string) error {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return err
	}
	if cfg.ProfileLinks == nil {
		cfg.ProfileLinks = make(map[string]string)
	}

	// Remove any existing case-insensitive link for this character
	for k := range cfg.ProfileLinks {
		if strings.EqualFold(k, charKey) {
			delete(cfg.ProfileLinks, k)
		}
	}

	cfg.ProfileLinks[charKey] = profileID
	if err := m.storer.SaveConfig(cfg); err != nil {
		return err
	}
	return m.ApplyProfileWithScope(profileID, charKey, false)
}

// UnlinkCharacter removes a character's link to any profile without altering its existing settings.
func (m *Manager) UnlinkCharacter(charKey string) error {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return err
	}
	if cfg.ProfileLinks != nil {
		modified := false
		for k := range cfg.ProfileLinks {
			if strings.EqualFold(k, charKey) {
				delete(cfg.ProfileLinks, k)
				modified = true
			}
		}
		if modified {
			return m.storer.SaveConfig(cfg)
		}
	}
	return nil
}

// SetProfileLinkedCharacters sets all characters linked to a profile, unlinking any omitted ones.
func (m *Manager) SetProfileLinkedCharacters(profileID string, charKeys []string) error {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return err
	}
	if cfg.ProfileLinks == nil {
		cfg.ProfileLinks = make(map[string]string)
	}

	// Remove existing links to profileID
	for k, v := range cfg.ProfileLinks {
		if v == profileID {
			delete(cfg.ProfileLinks, k)
		}
	}

	// Remove any duplicate links that match charKeys case-insensitively
	for _, newKey := range charKeys {
		for k := range cfg.ProfileLinks {
			if strings.EqualFold(k, newKey) {
				delete(cfg.ProfileLinks, k)
			}
		}
	}

	// Add new links with canonical casing
	for _, k := range charKeys {
		cfg.ProfileLinks[k] = profileID
	}

	if err := m.storer.SaveConfig(cfg); err != nil {
		return err
	}

	// Sync profile to all newly linked characters
	for _, k := range charKeys {
		_ = m.ApplyProfileWithScope(profileID, k, false)
	}

	return nil
}

// SyncProfileToLinkedCharacters updates all characters linked (manually or via tags) to profileID and its sub-profiles in AddOnSettings.txt.
func (m *Manager) SyncProfileToLinkedCharacters(profileID string) error {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return err
	}
	profiles, err := m.loadManifestProfiles()
	if err != nil {
		return err
	}

	hiddenChars := m.buildHiddenCharacterLookup(cfg)
	effectiveLinks := m.resolveEffectiveLinksWith(profiles, cfg, hiddenChars)

	for _, link := range effectiveLinks {
		if link.ProfileID == profileID && !m.isCharacterHidden(link.CharacterKey, cfg, hiddenChars) {
			_ = m.ApplyProfileWithScope(profileID, link.CharacterKey, false)
		}
	}

	// Cascade sync to any child sub-profiles that extend profileID
	for _, p := range profiles {
		if p.ParentID == profileID {
			for _, link := range effectiveLinks {
				if link.ProfileID == p.ID && !m.isCharacterHidden(link.CharacterKey, cfg, hiddenChars) {
					_ = m.ApplyProfileWithScope(p.ID, link.CharacterKey, false)
				}
			}
		}
	}

	return nil
}

// EffectiveCharacterTags returns normalized tags for a CharacterTags record,
// incorporating legacy Role/Environment values if not yet migrated.
func EffectiveCharacterTags(entry domain.CharacterTags) []string {
	if !entry.TagsMigrated && len(entry.Tags) == 0 && (entry.Role != "" || entry.Environment != "") {
		return tags.MigrateLegacyRoleEnv(entry.Role, entry.Environment, nil)
	}
	return tags.NormalizeTagsLossy(entry.Tags)
}

// SetProfileAutoLinkTags configures the character tag rule on a profile.
// When applyNow is true, the profile is immediately applied to all matched auto-linked characters.
func (m *Manager) SetProfileAutoLinkTags(profileID string, rawTags []string, matchMode string, applyNow bool) (Profile, error) {
	normTags, err := tags.NormalizeTags(rawTags)
	if err != nil {
		return Profile{}, err
	}
	normMode, err := tags.NormalizeMatchMode(matchMode)
	if err != nil {
		return Profile{}, err
	}

	profiles, err := m.loadManifestProfiles()
	if err != nil {
		return Profile{}, err
	}

	found := false
	for i := range profiles {
		if profiles[i].ID == profileID {
			profiles[i].AutoLinkTags = normTags
			if len(normTags) > 0 {
				profiles[i].AutoLinkMatchMode = normMode
			} else {
				profiles[i].AutoLinkMatchMode = ""
			}
			found = true
			break
		}
	}
	if !found {
		return Profile{}, fmt.Errorf("profile not found: %s", profileID)
	}

	if err := m.saveManifest(profiles); err != nil {
		return Profile{}, err
	}

	updatedList, err := m.ListProfiles()
	if err != nil {
		return Profile{}, err
	}
	var updated Profile
	for _, p := range updatedList {
		if p.ID == profileID {
			updated = p
			break
		}
	}

	if applyNow {
		for _, charKey := range updated.AutoLinkedChars {
			_ = m.ApplyProfileWithScope(profileID, charKey, false)
		}
	}

	return updated, nil
}

// SetProfileAddonTagRules validates and persists ordered addon tag rules on a profile.
// When syncLinked is true, all manually and tag-linked characters are updated immediately.
func (m *Manager) SetProfileAddonTagRules(profileID string, rules []AddonTagRule, syncLinked bool) (Profile, error) {
	cleanRules := make([]AddonTagRule, 0, len(rules))
	for i, r := range rules {
		action, err := tags.NormalizeRuleAction(r.Action)
		if err != nil {
			return Profile{}, fmt.Errorf("rule %d: %w", i+1, err)
		}
		mode, err := tags.NormalizeMatchMode(r.MatchMode)
		if err != nil {
			return Profile{}, fmt.Errorf("rule %d: %w", i+1, err)
		}
		normTags, err := tags.NormalizeTags(r.Tags)
		if err != nil {
			return Profile{}, fmt.Errorf("rule %d: %w", i+1, err)
		}
		if len(normTags) == 0 {
			return Profile{}, fmt.Errorf("rule %d: at least one tag is required", i+1)
		}
		id := strings.TrimSpace(r.ID)
		if id == "" {
			id = uuid.New().String()
		}
		cleanRules = append(cleanRules, AddonTagRule{
			ID:        id,
			Tags:      normTags,
			MatchMode: mode,
			Action:    action,
		})
	}

	profiles, err := m.loadManifestProfiles()
	if err != nil {
		return Profile{}, err
	}

	found := false
	for i := range profiles {
		if profiles[i].ID == profileID {
			profiles[i].AddonTagRules = cleanRules
			found = true
			break
		}
	}
	if !found {
		return Profile{}, fmt.Errorf("profile not found: %s", profileID)
	}

	if err := m.saveManifest(profiles); err != nil {
		return Profile{}, err
	}

	if syncLinked {
		_ = m.SyncProfileToLinkedCharacters(profileID)
	}

	updatedList, err := m.ListProfiles()
	if err != nil {
		return Profile{}, err
	}
	for _, p := range updatedList {
		if p.ID == profileID {
			return p, nil
		}
	}
	return Profile{}, fmt.Errorf("profile not found after update: %s", profileID)
}

// ResolveEffectiveLinks resolves each active character's effective profile link,
// honoring manual links over tag-based auto-links and breaking tag ties deterministically.
func (m *Manager) ResolveEffectiveLinks() (map[string]EffectiveCharacterLink, error) {
	profiles, err := m.loadManifestProfiles()
	if err != nil {
		return nil, err
	}
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, err
	}
	if profChanged, cfgChanged := migrateLegacyAutoSwitchMappingsLocked(profiles, &cfg); profChanged || cfgChanged {
		if profChanged {
			_ = m.saveManifest(profiles)
		}
		if cfgChanged {
			_ = m.storer.SaveConfig(cfg)
		}
	}

	hiddenChars := m.buildHiddenCharacterLookup(cfg)
	return m.resolveEffectiveLinksWith(profiles, cfg, hiddenChars), nil
}

// MigrateLegacyAutoSwitchMappings converts legacy CharacterAutoSwitchConfig.Mappings
// into profile AutoLinkTags once on upgrade.
func (m *Manager) MigrateLegacyAutoSwitchMappings() error {
	profiles, err := m.loadManifestProfiles()
	if err != nil {
		return err
	}
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return err
	}
	profChanged, cfgChanged := migrateLegacyAutoSwitchMappingsLocked(profiles, &cfg)
	if profChanged {
		if err := m.saveManifest(profiles); err != nil {
			return err
		}
	}
	if cfgChanged {
		if err := m.storer.SaveConfig(cfg); err != nil {
			return err
		}
	}
	return nil
}

func migrateLegacyAutoSwitchMappingsLocked(profiles []Profile, cfg *store.Config) (profChanged bool, cfgChanged bool) {
	if cfg == nil || cfg.CharacterAutoSwitch.MigratedToProfileTags || len(cfg.CharacterAutoSwitch.Mappings) == 0 {
		return false, false
	}

	profileIdxByID := make(map[string]int, len(profiles))
	for i := range profiles {
		profileIdxByID[profiles[i].ID] = i
	}

	grouped := make(map[string][][]string)
	for rawKey, rawPID := range cfg.CharacterAutoSwitch.Mappings {
		pID := strings.TrimSpace(rawPID)
		if pID == "" {
			continue
		}
		if _, exists := profileIdxByID[pID]; !exists {
			continue
		}
		parsedTags, ok := tags.MigrateLegacyAutoSwitchKey(rawKey)
		if !ok || len(parsedTags) == 0 {
			continue
		}
		grouped[pID] = append(grouped[pID], parsedTags)
	}

	for pID, tagSets := range grouped {
		idx := profileIdxByID[pID]
		if len(profiles[idx].AutoLinkTags) > 0 {
			continue
		}
		if len(tagSets) == 1 {
			profiles[idx].AutoLinkTags = tagSets[0]
			profiles[idx].AutoLinkMatchMode = tags.MatchModeAll
		} else {
			profiles[idx].AutoLinkTags = tags.MergeTags(tagSets...)
			profiles[idx].AutoLinkMatchMode = tags.MatchModeAny
		}
		profChanged = true
	}

	cfg.CharacterAutoSwitch.Mappings = make(map[string]string)
	cfg.CharacterAutoSwitch.MigratedToProfileTags = true
	cfgChanged = true
	return profChanged, cfgChanged
}

func (m *Manager) resolveEffectiveLinksWith(profiles []Profile, cfg store.Config, hiddenChars map[string]bool) map[string]EffectiveCharacterLink {
	result := make(map[string]EffectiveCharacterLink)
	if len(profiles) == 0 {
		return result
	}

	profileByID := make(map[string]Profile, len(profiles))
	for _, p := range profiles {
		profileByID[p.ID] = p
	}

	// Collect canonical character keys from scopes, manual links, and character tags.
	canonicalKeys := make(map[string]string)
	registerKey := func(k string) {
		trimmed := strings.TrimSpace(k)
		if trimmed == "" || m.isCharacterHidden(trimmed, cfg, hiddenChars) {
			return
		}
		lower := strings.ToLower(trimmed)
		if _, exists := canonicalKeys[lower]; !exists {
			canonicalKeys[lower] = trimmed
		}
	}

	if scopes, err := m.GetMergedScopes(); err == nil {
		for _, c := range scopes.Characters {
			if !c.IsHidden {
				registerKey(c.Key)
			}
		}
	}
	for k := range cfg.ProfileLinks {
		registerKey(k)
	}
	for k := range cfg.CharacterTags {
		registerKey(k)
	}

	// Build case-insensitive lookup for CharacterTags and ProfileLinks
	charTagsLookup := make(map[string][]string, len(cfg.CharacterTags))
	for k, v := range cfg.CharacterTags {
		eff := EffectiveCharacterTags(v)
		if len(eff) > 0 {
			charTagsLookup[strings.ToLower(k)] = eff
		}
	}
	manualLinksLookup := make(map[string]string, len(cfg.ProfileLinks))
	for k, pID := range cfg.ProfileLinks {
		manualLinksLookup[strings.ToLower(k)] = pID
	}

	type tagCandidate struct {
		profile   Profile
		mode      string
		matchCnt  int
		matched   []string
	}

	for lowerKey, canonicalKey := range canonicalKeys {
		// 1. Manual link takes highest precedence
		if pID, hasManual := manualLinksLookup[lowerKey]; hasManual && pID != "" {
			if prof, exists := profileByID[pID]; exists {
				result[canonicalKey] = EffectiveCharacterLink{
					CharacterKey: canonicalKey,
					ProfileID:    prof.ID,
					ProfileName:  prof.Name,
					Source:       "manual",
				}
				continue
			}
		}

		// 2. Tag-based auto-linking
		charTags := charTagsLookup[lowerKey]
		if len(charTags) == 0 {
			continue
		}

		var candidates []tagCandidate
		for _, p := range profiles {
			if len(p.AutoLinkTags) == 0 {
				continue
			}
			mode := p.AutoLinkMatchMode
			if mode == "" {
				mode = tags.MatchModeAll
			}
			if !tags.MatchesTagRule(charTags, p.AutoLinkTags, mode) {
				continue
			}
			var matched []string
			for _, rt := range p.AutoLinkTags {
				if norm, err := tags.NormalizeTag(rt); err == nil {
					if tags.MatchesTagRule(charTags, []string{norm}, tags.MatchModeAll) {
						matched = append(matched, norm)
					}
				}
			}
			candidates = append(candidates, tagCandidate{
				profile:  p,
				mode:     mode,
				matchCnt: tags.CountMatchedTags(charTags, p.AutoLinkTags),
				matched:  matched,
			})
		}

		if len(candidates) == 0 {
			continue
		}

		sort.Slice(candidates, func(i, j int) bool {
			if candidates[i].matchCnt != candidates[j].matchCnt {
				return candidates[i].matchCnt > candidates[j].matchCnt
			}
			if candidates[i].mode != candidates[j].mode {
				return candidates[i].mode == tags.MatchModeAll
			}
			return candidates[i].profile.ID < candidates[j].profile.ID
		})

		winner := candidates[0]
		var conflicts []string
		for _, c := range candidates[1:] {
			conflicts = append(conflicts, c.profile.ID)
		}

		result[canonicalKey] = EffectiveCharacterLink{
			CharacterKey:        canonicalKey,
			ProfileID:           winner.profile.ID,
			ProfileName:         winner.profile.Name,
			Source:              "tag",
			MatchedTags:         winner.matched,
			ConflictingProfiles: conflicts,
		}
	}

	return result
}

func lookupAddonUserTags(cfgAddonTags map[string][]string, folderName string) []string {
	if len(cfgAddonTags) == 0 {
		return nil
	}
	if direct, ok := cfgAddonTags[folderName]; ok {
		return direct
	}
	for k, v := range cfgAddonTags {
		if strings.EqualFold(k, folderName) {
			return v
		}
	}
	return nil
}

func effectiveAddonTags(addon domain.Addon, cfgAddonTags map[string][]string) []string {
	folderName := filepath.Base(addon.InstalledPath)
	sourceTags := tags.ComputeAddonSourceTags(addon.Metadata.Category, addon.IsLibrary, addon.Metadata.Tags)
	userTags := lookupAddonUserTags(cfgAddonTags, folderName)
	return tags.MergeTags(sourceTags, userTags)
}

func (m *Manager) applyAddonTagRulesToMap(addonMap map[string]bool, rules []AddonTagRule, installed []domain.Addon, cfgAddonTags map[string][]string) {
	if len(rules) == 0 || len(installed) == 0 {
		return
	}
	for _, addon := range installed {
		folderName := filepath.Base(addon.InstalledPath)
		if folderName == "" || folderName == "." {
			continue
		}
		effTags := effectiveAddonTags(addon, cfgAddonTags)
		if len(effTags) == 0 {
			continue
		}
		for _, rule := range rules {
			if tags.MatchesTagRule(effTags, rule.Tags, rule.MatchMode) {
				addonMap[folderName] = (rule.Action == tags.RuleActionEnable)
			}
		}
	}
}

func (m *Manager) applyAddonTagRulesToDetails(details []ProfileAddonDetail, rules []AddonTagRule, installed []domain.Addon, cfgAddonTags map[string][]string) []ProfileAddonDetail {
	if len(rules) == 0 || len(installed) == 0 {
		return details
	}
	idxByDir := make(map[string]int, len(details))
	for i, d := range details {
		idxByDir[strings.ToLower(d.AddonDir)] = i
	}

	for _, addon := range installed {
		folderName := filepath.Base(addon.InstalledPath)
		if folderName == "" || folderName == "." {
			continue
		}
		effTags := effectiveAddonTags(addon, cfgAddonTags)
		if len(effTags) == 0 {
			continue
		}

		var lastRule *AddonTagRule
		for i := range rules {
			if tags.MatchesTagRule(effTags, rules[i].Tags, rules[i].MatchMode) {
				lastRule = &rules[i]
			}
		}
		if lastRule == nil {
			continue
		}

		enabled := lastRule.Action == tags.RuleActionEnable
		lowerDir := strings.ToLower(folderName)
		if idx, exists := idxByDir[lowerDir]; exists {
			details[idx].Enabled = enabled
			details[idx].TagRuleControlled = true
			details[idx].MatchedRuleAction = lastRule.Action
			details[idx].MatchedRuleTags = append([]string(nil), lastRule.Tags...)
		} else {
			idxByDir[lowerDir] = len(details)
			details = append(details, ProfileAddonDetail{
				AddonDir:          folderName,
				Enabled:           enabled,
				TagRuleControlled: true,
				MatchedRuleAction: lastRule.Action,
				MatchedRuleTags:   append([]string(nil), lastRule.Tags...),
			})
		}
	}

	return details
}

// CopyScopeSettings duplicates the addon enabled/disabled states from sourceScope to targetScope.
func (m *Manager) CopyScopeSettings(sourceScope string, targetScope string, syncCharacters bool) error {
	targetFile, err := m.getTargetFile()
	if err != nil {
		return err
	}

	cfg, _ := m.storer.GetConfig()
	scopes, _ := m.GetMergedScopes()
	var sourceAccountChars []string
	var targetAccountChars []string

	if strings.HasPrefix(sourceScope, "account:") {
		sourceAccountChars = GetActiveAccountCharacterKeys(scopes, sourceScope)
	}
	if strings.HasPrefix(targetScope, "account:") {
		targetAccountChars = GetActiveAccountCharacterKeys(scopes, targetScope)
	}

	var sourceMap map[string]bool

	// 1. If source is a profile
	if strings.HasPrefix(sourceScope, "profile:") {
		profileID := strings.TrimPrefix(sourceScope, "profile:")
		profilesDir, pErr := m.getProfilesDir()
		if pErr != nil {
			return pErr
		}
		profileFile := filepath.Join(profilesDir, profileID+".txt")
		sMap, sErr := ParseAddOnSettings(profileFile)
		if sErr != nil {
			return fmt.Errorf("failed to read source profile: %w", sErr)
		}
		sourceMap = sMap
	} else {
		// Read from AddOnSettings.txt
		sMap, sErr := ParseAddOnSettingsScoped(targetFile, sourceScope, sourceAccountChars)
		if sErr != nil {
			return fmt.Errorf("failed to read source settings: %w", sErr)
		}
		sourceMap = sMap
	}

	// 2. If target is a profile
	if strings.HasPrefix(targetScope, "profile:") {
		profileID := strings.TrimPrefix(targetScope, "profile:")
		profilesDir, pErr := m.getProfilesDir()
		if pErr != nil {
			return pErr
		}
		profileFile := filepath.Join(profilesDir, profileID+".txt")
		var sb strings.Builder
		sb.WriteString("#Version 101038\n#AddOnsEnabled 1\n#Default\n")
		for addon, en := range sourceMap {
			val := "0"
			if en {
				val = "1"
			}
			sb.WriteString(fmt.Sprintf("%s %s\n", addon, val))
		}
		if err := os.WriteFile(profileFile, []byte(sb.String()), 0644); err != nil {
			return err
		}
		return m.SyncProfileToLinkedCharacters(profileID)
	}

	// 3. Target is in AddOnSettings.txt
	for addon, enabled := range sourceMap {
		_ = SetAddonEnabledInSettingsScoped(targetFile, addon, enabled, ScopeOptions{
			Scope:          targetScope,
			SyncCharacters: syncCharacters,
			AccountChars:   targetAccountChars,
		})
	}

	// 4. If target character is linked to a profile, keep the profile in sync too
	if cfg.ProfileLinks != nil {
		if linkedPID, ok := cfg.ProfileLinks[targetScope]; ok && linkedPID != "" {
			_ = m.CopyScopeSettings(targetScope, "profile:"+linkedPID, false)
		}
	}

	return nil
}

func (m *Manager) saveManifest(profiles []Profile) error {
	manifestPath, err := m.getManifestPath()
	if err != nil {
		return err
	}

	data, err := json.MarshalIndent(profiles, "", "  ")
	if err != nil {
		return err
	}

	return os.WriteFile(manifestPath, data, 0644)
}

func copyFile(src, dst string) error {
	sourceFileStat, err := os.Stat(src)
	if err != nil {
		return err
	}

	if !sourceFileStat.Mode().IsRegular() {
		return fmt.Errorf("%s is not a regular file", src)
	}

	source, err := os.Open(src)
	if err != nil {
		return err
	}
	defer source.Close()

	destination, err := os.Create(dst)
	if err != nil {
		return err
	}
	defer destination.Close()

	_, err = io.Copy(destination, source)
	return err
}
