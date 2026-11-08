package profile

import (
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/google/uuid"
	"gitlab.com/bherville/mundus/libs/core/logger"
	"gitlab.com/bherville/mundus/libs/core/store"
)

type Profile struct {
	ID               string    `json:"id"`
	Name             string    `json:"name"`
	CreatedAt        time.Time `json:"created_at"`
	SourceScope      string    `json:"source_scope,omitempty"` // "all", "global", "account:...", "char:..."
	LinkedCharacters []string  `json:"linked_characters,omitempty"`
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

func (m *Manager) ListProfiles() ([]Profile, error) {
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

	cfg, _ := m.storer.GetConfig()
	if cfg.ProfileLinks != nil {
		for i := range profiles {
			pID := profiles[i].ID
			var linked []string
			for charKey, targetID := range cfg.ProfileLinks {
				if targetID == pID {
					linked = append(linked, charKey)
				}
			}
			profiles[i].LinkedCharacters = linked
		}
	}

	return profiles, nil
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
		cfg, _ := m.storer.GetConfig()
		scopes, _ := DiscoverScopes(cfg.AddonPath, cfg.SavedVariablesPath)
		var accountChars []string
		if strings.HasPrefix(scope, "account:") {
			accName := strings.TrimPrefix(scope, "account:")
			for _, acc := range scopes.Accounts {
				if strings.EqualFold(acc.Name, accName) {
					for _, c := range acc.Characters {
						accountChars = append(accountChars, c.Key)
					}
				}
			}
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

	profiles, err := m.ListProfiles()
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

	// If targetScope is empty or "all", apply whole file
	if targetScope == "" || targetScope == "all" {
		if err := copyFile(sourcePath, targetFile); err != nil {
			return fmt.Errorf("failed to apply profile: %w", err)
		}
		return nil
	}

	// Otherwise, load loadout states from source file and apply to target scope
	sourceMap, err := ParseAddOnSettings(sourcePath)
	if err != nil {
		return fmt.Errorf("failed to parse profile loadout: %w", err)
	}

	cfg, _ := m.storer.GetConfig()
	scopes, _ := DiscoverScopes(cfg.AddonPath, cfg.SavedVariablesPath)
	var accountChars []string
	if strings.HasPrefix(targetScope, "account:") {
		accName := strings.TrimPrefix(targetScope, "account:")
		for _, acc := range scopes.Accounts {
			if strings.EqualFold(acc.Name, accName) {
				for _, c := range acc.Characters {
					accountChars = append(accountChars, c.Key)
				}
			}
		}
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
	profiles, err := m.ListProfiles()
	if err != nil {
		return err
	}

	var updated []Profile
	for _, p := range profiles {
		if p.ID != id {
			updated = append(updated, p)
		}
	}

	if err := m.saveManifest(updated); err != nil {
		return err
	}

	profilesDir, err := m.getProfilesDir()
	if err != nil {
		return err
	}
	os.Remove(filepath.Join(profilesDir, id+".txt"))

	// Clean up any links pointing to id
	cfg, err := m.storer.GetConfig()
	if err == nil && cfg.ProfileLinks != nil {
		modified := false
		for k, v := range cfg.ProfileLinks {
			if v == id {
				delete(cfg.ProfileLinks, k)
				modified = true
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
	return ParseAddOnSettings(sourcePath)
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

	profiles, err := m.ListProfiles()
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

	newProfile := Profile{
		ID:          newID,
		Name:        trimmed,
		CreatedAt:   time.Now(),
		SourceScope: source.SourceScope,
	}

	updated := append(profiles, newProfile)
	if err := m.saveManifest(updated); err != nil {
		_ = os.Remove(destPath)
		return Profile{}, err
	}

	logger.Infof("Successfully duplicated profile %s to %s (%s)", sourceID, newID, trimmed)
	return newProfile, nil
}

// RenameProfile updates the name of an existing profile.
func (m *Manager) RenameProfile(id string, newName string) error {
	trimmed := strings.TrimSpace(newName)
	if trimmed == "" {
		return fmt.Errorf("profile name cannot be empty")
	}

	profiles, err := m.ListProfiles()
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

// SyncProfileToLinkedCharacters updates all characters linked to profileID in AddOnSettings.txt.
func (m *Manager) SyncProfileToLinkedCharacters(profileID string) error {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return err
	}
	for charKey, pID := range cfg.ProfileLinks {
		if pID == profileID {
			_ = m.ApplyProfileWithScope(profileID, charKey, false)
		}
	}
	return nil
}

// CopyScopeSettings duplicates the addon enabled/disabled states from sourceScope to targetScope.
func (m *Manager) CopyScopeSettings(sourceScope string, targetScope string, syncCharacters bool) error {
	targetFile, err := m.getTargetFile()
	if err != nil {
		return err
	}

	cfg, _ := m.storer.GetConfig()
	scopes, _ := DiscoverScopes(cfg.AddonPath, cfg.SavedVariablesPath)
	var sourceAccountChars []string
	var targetAccountChars []string

	for _, acc := range scopes.Accounts {
		if strings.EqualFold(acc.Key, sourceScope) {
			for _, c := range acc.Characters {
				sourceAccountChars = append(sourceAccountChars, c.Key)
			}
		}
		if strings.EqualFold(acc.Key, targetScope) {
			for _, c := range acc.Characters {
				targetAccountChars = append(targetAccountChars, c.Key)
			}
		}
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
