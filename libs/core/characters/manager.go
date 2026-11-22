package characters

import (
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/profile"
	"gitlab.com/bherville/mundus/libs/core/store"
	"gitlab.com/bherville/mundus/libs/core/tags"
)

// Manager coordinates character discovery, SavedVariables parsing, and local portraits.
type Manager struct {
	storer    store.LocalStorer
	parser    *Parser
	portraits *PortraitManager
}

// NewManager creates a character Manager backed by storer.
// If portraitsDir is empty, PortraitManager uses the default Mundus config directory.
func NewManager(storer store.LocalStorer, portraitsDir string) (*Manager, error) {
	pm, err := NewPortraitManager(portraitsDir)
	if err != nil {
		return nil, err
	}
	return &Manager{
		storer:    storer,
		parser:    NewParser(),
		portraits: pm,
	}, nil
}

// List returns all non-hidden characters merged from MundusAdvisor.lua and AddonScopes,
// enriched with portrait references (including thumbnail DataURLs for stored portraits).
func (m *Manager) List() ([]Character, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, err
	}

	var parsed ParsedSavedVars
	svPath := m.resolveSavedVarsFile(&cfg)
	if svPath != "" {
		if p, parseErr := m.parser.ParseFile(svPath); parseErr == nil {
			parsed = p
		}
	}

	var scopes domain.AddonScopes
	if cfg.AddonPath != "" || cfg.SavedVariablesPath != "" {
		if discovered, discErr := profile.DiscoverScopes(cfg.AddonPath, cfg.SavedVariablesPath); discErr == nil {
			scopes = profile.MergeScopes(discovered, cfg.CustomAccounts, cfg.HiddenScopes)
		}
	}

	hiddenSet := make(map[string]bool, len(cfg.HiddenScopes))
	for _, h := range cfg.HiddenScopes {
		hiddenSet[strings.ToLower(strings.TrimSpace(h))] = true
	}

	portraits, _, _, _ := m.portraits.GetManifestSnapshot(true)

	merged := mergeCharactersAndScopes(parsed.Characters, scopes, hiddenSet)
	for i := range merged {
		attachPortrait(&merged[i], portraits)
		attachTags(&merged[i], cfg.CharacterTags)
	}

	sort.Slice(merged, func(i, j int) bool {
		if merged[i].AccountName != merged[j].AccountName {
			return merged[i].AccountName < merged[j].AccountName
		}
		return merged[i].Name < merged[j].Name
	})

	return merged, nil
}

// Get returns a single character by key (or case-insensitive name fallback).
func (m *Manager) Get(keyOrName string) (*Character, error) {
	chars, err := m.List()
	if err != nil {
		return nil, err
	}
	needle := strings.TrimSpace(keyOrName)
	for i := range chars {
		if strings.EqualFold(chars[i].Key, needle) || strings.EqualFold(chars[i].ID, needle) {
			c := chars[i]
			return &c, nil
		}
	}
	for i := range chars {
		if strings.EqualFold(chars[i].Name, needle) {
			c := chars[i]
			return &c, nil
		}
	}
	return nil, fmt.Errorf("character %q not found", keyOrName)
}

// GetShowcaseStatus returns installation, SavedVariables, and portrait capture status.
func (m *Manager) GetShowcaseStatus() (ShowcaseStatus, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return ShowcaseStatus{}, err
	}

	status := ShowcaseStatus{
		AdvisorInstalled: m.isAdvisorInstalled(&cfg),
		Capture: CaptureStatus{
			AddonCaptureMode:    "unknown",
			AutoPortraitEnabled: cfg.CharactersAutoPortrait,
			ScreenshotsDir:      m.resolveScreenshotsDir(&cfg),
		},
	}

	svPath := m.resolveSavedVarsFile(&cfg)
	if svPath != "" {
		status.SavedVariablesPath = svPath
		if _, statErr := os.Stat(svPath); statErr == nil {
			status.SavedVariablesFound = true
			if parsed, parseErr := m.parser.ParseFile(svPath); parseErr == nil {
				status.CharactersModuleDetected = parsed.CharactersModuleDetected
				status.Capture.AddonCaptureMode = parsed.AddonCaptureMode
				status.Capture.LastMarker = parsed.LastMarker
			}
		}
	}

	_, lastKey, lastAt, err := m.portraits.GetManifestSnapshot(false)
	if err == nil {
		status.Capture.LastMatchedKey = lastKey
		status.Capture.LastMatchedAt = lastAt
	}

	return status, nil
}

// ListScreenshots returns supported images in the active ESO Screenshots directory.
func (m *Manager) ListScreenshots() ([]ScreenshotInfo, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, err
	}
	ssDir := m.resolveScreenshotsDir(&cfg)
	if ssDir == "" {
		return nil, nil
	}
	return m.portraits.ListScreenshots(ssDir)
}

// SetPortrait stores srcPath as the manual portrait for the character matching keyOrName.
func (m *Manager) SetPortrait(keyOrName, srcPath string) (PortraitRef, error) {
	c, err := m.Get(keyOrName)
	if err != nil {
		return PortraitRef{}, err
	}
	ref, err := m.portraits.SetPortrait(c.Key, srcPath, PortraitSourceManual)
	if err != nil {
		return PortraitRef{}, err
	}
	ref.RaceSlug = c.Race.Slug
	ref.Gender = c.Gender
	return ref, nil
}

// ClearPortrait removes any stored portrait for the character matching keyOrName.
func (m *Manager) ClearPortrait(keyOrName string) error {
	c, err := m.Get(keyOrName)
	if err != nil {
		return err
	}
	return m.portraits.ClearPortrait(c.Key)
}

// SetEmblemPortrait switches the character's portrait to the non-bust class/alliance emblem.
func (m *Manager) SetEmblemPortrait(keyOrName string) (PortraitRef, error) {
	c, err := m.Get(keyOrName)
	if err != nil {
		return PortraitRef{}, err
	}
	ref, err := m.portraits.SetEmblemPortrait(c.Key)
	if err != nil {
		return PortraitRef{}, err
	}
	ref.RaceSlug = c.Race.Slug
	ref.Gender = c.Gender
	return ref, nil
}

// GetPortraitDataURL returns the stored portrait data URL for keyOrName, or empty if using default art.
func (m *Manager) GetPortraitDataURL(keyOrName string) (string, error) {
	c, err := m.Get(keyOrName)
	if err != nil {
		return "", err
	}
	ref, err := m.portraits.GetPortrait(c.Key, true)
	if err != nil || ref == nil {
		return "", err
	}
	return ref.DataURL, nil
}

// NormalizeRole validates and normalizes a character role selection ("none"/"" -> "", "dps", "healer", "tank").
func NormalizeRole(role string) (string, error) {
	switch strings.ToLower(strings.TrimSpace(role)) {
	case "", "none", "-", "unset":
		return RoleNone, nil
	case RoleDPS:
		return RoleDPS, nil
	case RoleHealer:
		return RoleHealer, nil
	case RoleTank:
		return RoleTank, nil
	default:
		return "", fmt.Errorf("invalid role %q (valid: none, dps, healer, tank)", role)
	}
}

// NormalizeEnvironment validates and normalizes a character environment selection ("none"/"" -> "", "pve", "pvp").
func NormalizeEnvironment(env string) (string, error) {
	switch strings.ToLower(strings.TrimSpace(env)) {
	case "", "none", "-", "unset":
		return EnvironmentNone, nil
	case EnvironmentPvE:
		return EnvironmentPvE, nil
	case EnvironmentPvP:
		return EnvironmentPvP, nil
	default:
		return "", fmt.Errorf("invalid environment %q (valid: none, pve, pvp)", env)
	}
}

// ValidAutoSwitchMappingKeys returns all supported Role+Environment, Role, and Environment mapping keys in precedence order.
func ValidAutoSwitchMappingKeys() []string {
	return []string{
		"dps+pve",
		"dps+pvp",
		"healer+pve",
		"healer+pvp",
		"tank+pve",
		"tank+pvp",
		"role:dps",
		"role:healer",
		"role:tank",
		"env:pve",
		"env:pvp",
	}
}

// NormalizeAutoSwitchMappingKey validates and canonicalizes a mapping key for CharacterAutoSwitchConfig.Mappings.
func NormalizeAutoSwitchMappingKey(key string) (string, error) {
	raw := strings.ToLower(strings.TrimSpace(key))
	if raw == "" {
		return "", fmt.Errorf("mapping key cannot be empty")
	}

	if strings.HasPrefix(raw, "role:") {
		r, err := NormalizeRole(strings.TrimPrefix(raw, "role:"))
		if err != nil || r == RoleNone {
			return "", fmt.Errorf("invalid role mapping key %q", key)
		}
		return "role:" + r, nil
	}

	if strings.HasPrefix(raw, "env:") {
		e, err := NormalizeEnvironment(strings.TrimPrefix(raw, "env:"))
		if err != nil || e == EnvironmentNone {
			return "", fmt.Errorf("invalid environment mapping key %q", key)
		}
		return "env:" + e, nil
	}

	normalizedCombo := strings.ReplaceAll(strings.ReplaceAll(raw, "|", "+"), "/", "+")
	parts := strings.Split(normalizedCombo, "+")
	if len(parts) == 2 {
		r, rErr := NormalizeRole(parts[0])
		e, eErr := NormalizeEnvironment(parts[1])
		if rErr == nil && eErr == nil && r != RoleNone && e != EnvironmentNone {
			return r + "+" + e, nil
		}
	}

	return "", fmt.Errorf("invalid auto-switch mapping key %q (valid: dps+pve, dps+pvp, healer+pve, healer+pvp, tank+pve, tank+pvp, role:dps, role:healer, role:tank, env:pve, env:pvp)", key)
}

// SetCharacterTags validates, normalizes, and persists a character's tags.
// If optional auto-switching is enabled and a profile tag rule matches (without overriding a manual link),
// it applies the resolved profile strictly to that character's scope ("char:...").
func (m *Manager) SetCharacterTags(keyOrName string, rawTags []string) (TagUpdateResult, error) {
	normalized, err := tags.NormalizeTags(rawTags)
	if err != nil {
		return TagUpdateResult{}, err
	}

	c, err := m.Get(keyOrName)
	if err != nil {
		return TagUpdateResult{}, err
	}

	cfg, err := m.storer.GetConfig()
	if err != nil {
		return TagUpdateResult{}, err
	}
	if cfg.CharacterTags == nil {
		cfg.CharacterTags = make(map[string]domain.CharacterTags)
	}

	for existingKey := range cfg.CharacterTags {
		if strings.EqualFold(existingKey, c.Key) && existingKey != c.Key {
			delete(cfg.CharacterTags, existingKey)
		}
	}

	if len(normalized) == 0 {
		delete(cfg.CharacterTags, c.Key)
	} else {
		cfg.CharacterTags[c.Key] = domain.CharacterTags{
			Tags:         normalized,
			TagsMigrated: true,
		}
	}

	if err := m.storer.SaveConfig(cfg); err != nil {
		return TagUpdateResult{}, err
	}

	c.Tags = normalized
	c.Role, c.Environment = tags.DeriveLegacyRoleEnv(normalized)
	res := TagUpdateResult{Character: *c}

	pm := profile.NewManager(m.storer)
	if links, linkErr := pm.ResolveEffectiveLinks(); linkErr == nil {
		var matched *profile.EffectiveCharacterLink
		if l, ok := links[c.Key]; ok {
			matched = &l
		} else {
			for k, l := range links {
				if strings.EqualFold(k, c.Key) {
					copyLink := l
					matched = &copyLink
					break
				}
			}
		}
		if matched != nil {
			res.MatchedProfileID = matched.ProfileID
			res.MatchedProfileName = matched.ProfileName
			res.LinkSource = matched.Source
		}
	}

	// Re-read config in case ResolveEffectiveLinks migrated legacy auto-switch mappings.
	if latestCfg, cfgErr := m.storer.GetConfig(); cfgErr == nil {
		cfg = latestCfg
	}

	// Safety: auto-switching is off by default and never alters addons when tags are empty.
	if !cfg.CharacterAutoSwitch.Enabled || len(normalized) == 0 || res.MatchedProfileID == "" {
		return res, nil
	}

	// Manual character-to-profile links always take precedence over tag-based switching.
	if res.LinkSource == "manual" {
		res.AutoSwitchSkipped = "manual_link"
		return res, nil
	}

	// Strictly require a character scope so other characters or global defaults are never altered.
	if !strings.HasPrefix(c.Key, "char:") {
		res.AutoSwitchSkipped = "invalid_scope"
		res.AutoSwitchError = fmt.Sprintf("cannot auto-switch without a character scope for %q", c.Key)
		return res, nil
	}

	if err := pm.ApplyProfileWithScope(res.MatchedProfileID, c.Key, false); err != nil {
		res.AutoSwitchError = fmt.Sprintf("failed to apply profile %q: %v", res.MatchedProfileName, err)
		return res, nil
	}

	res.SwitchedProfileID = res.MatchedProfileID
	res.SwitchedProfileName = res.MatchedProfileName
	return res, nil
}

// ListAllTags returns sorted unique canonical tags currently assigned across all active characters.
func (m *Manager) ListAllTags() ([]string, error) {
	chars, err := m.List()
	if err != nil {
		return nil, err
	}
	var groups [][]string
	for _, c := range chars {
		if len(c.Tags) > 0 {
			groups = append(groups, c.Tags)
		}
	}
	merged := tags.MergeTags(groups...)
	if merged == nil {
		return []string{}, nil
	}
	return merged, nil
}

// GetAutoSwitchConfig returns the optional automatic profile switching configuration.
func (m *Manager) GetAutoSwitchConfig() (domain.CharacterAutoSwitchConfig, error) {
	_ = profile.NewManager(m.storer).MigrateLegacyAutoSwitchMappings()
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return domain.CharacterAutoSwitchConfig{}, err
	}
	out := cfg.CharacterAutoSwitch
	if out.Mappings == nil {
		out.Mappings = make(map[string]string)
	}
	return out, nil
}

// SetAutoSwitchConfig validates and persists the optional automatic profile switching configuration.
func (m *Manager) SetAutoSwitchConfig(next domain.CharacterAutoSwitchConfig) (domain.CharacterAutoSwitchConfig, error) {
	cleanMappings := make(map[string]string)
	for rawKey, rawProfileID := range next.Mappings {
		normKey, err := NormalizeAutoSwitchMappingKey(rawKey)
		if err != nil {
			return domain.CharacterAutoSwitchConfig{}, err
		}
		trimmedID := strings.TrimSpace(rawProfileID)
		if trimmedID != "" {
			cleanMappings[normKey] = trimmedID
		}
	}

	cfg, err := m.storer.GetConfig()
	if err != nil {
		return domain.CharacterAutoSwitchConfig{}, err
	}
	cfg.CharacterAutoSwitch = domain.CharacterAutoSwitchConfig{
		Enabled:               next.Enabled,
		Mappings:              cleanMappings,
		MigratedToProfileTags: next.MigratedToProfileTags || cfg.CharacterAutoSwitch.MigratedToProfileTags,
	}
	if err := m.storer.SaveConfig(cfg); err != nil {
		return domain.CharacterAutoSwitchConfig{}, err
	}
	if len(cleanMappings) > 0 && !cfg.CharacterAutoSwitch.MigratedToProfileTags {
		_ = profile.NewManager(m.storer).MigrateLegacyAutoSwitchMappings()
		if reloaded, rErr := m.storer.GetConfig(); rErr == nil {
			return reloaded.CharacterAutoSwitch, nil
		}
	}
	return cfg.CharacterAutoSwitch, nil
}

func resolveAutoSwitchProfileID(mappings map[string]string, role, env string) string {
	if len(mappings) == 0 {
		return ""
	}
	var candidates []string
	if role != RoleNone && env != EnvironmentNone {
		candidates = append(candidates, role+"+"+env)
	}
	if role != RoleNone {
		candidates = append(candidates, "role:"+role)
	}
	if env != EnvironmentNone {
		candidates = append(candidates, "env:"+env)
	}
	for _, key := range candidates {
		if id := strings.TrimSpace(mappings[key]); id != "" {
			return id
		}
	}
	return ""
}

func (m *Manager) resolveContextPaths(cfg *store.Config) (addonsDir, svDir string) {
	if cfg == nil {
		return "", ""
	}
	active := m.storer.GetActiveContext()
	if active != "" {
		if ctx, ok := cfg.Contexts[active]; ok {
			addonsDir = ctx.AddonPath
			svDir = ctx.SavedVariablesPath
		}
	}
	if addonsDir == "" && cfg.DefaultContext != "" {
		if ctx, ok := cfg.Contexts[cfg.DefaultContext]; ok {
			addonsDir = ctx.AddonPath
			svDir = ctx.SavedVariablesPath
		}
	}
	if addonsDir == "" {
		addonsDir = cfg.AddonPath
	}
	if svDir == "" {
		svDir = cfg.SavedVariablesPath
	}
	if svDir == "" && addonsDir != "" {
		// Standard ESO layout: .../live/AddOns -> .../live/SavedVariables
		cleanAddons := filepath.Clean(addonsDir)
		if strings.EqualFold(filepath.Base(cleanAddons), "AddOns") {
			svDir = filepath.Join(filepath.Dir(cleanAddons), "SavedVariables")
		}
	}
	return addonsDir, svDir
}

func (m *Manager) resolveSavedVarsFile(cfg *store.Config) string {
	_, svDir := m.resolveContextPaths(cfg)
	if svDir == "" {
		return ""
	}
	return filepath.Join(svDir, "MundusAdvisor.lua")
}

func (m *Manager) resolveScreenshotsDir(cfg *store.Config) string {
	addonsDir, svDir := m.resolveContextPaths(cfg)
	if addonsDir != "" {
		return ResolveScreenshotsDir(addonsDir)
	}
	if svDir != "" {
		cleanSV := filepath.Clean(svDir)
		if strings.EqualFold(filepath.Base(cleanSV), "SavedVariables") {
			return filepath.Join(filepath.Dir(cleanSV), "Screenshots")
		}
	}
	return ""
}

func (m *Manager) isAdvisorInstalled(cfg *store.Config) bool {
	addonsDir, _ := m.resolveContextPaths(cfg)
	if addonsDir == "" {
		return false
	}
	for _, folder := range []string{"MundusAdvisor", "!MundusAdvisor"} {
		info, err := os.Stat(filepath.Join(addonsDir, folder))
		if err == nil && info.IsDir() {
			return true
		}
	}
	return false
}

func mergeCharactersAndScopes(parsed []Character, scopes domain.AddonScopes, hiddenSet map[string]bool) []Character {
	result := make([]Character, 0, len(parsed)+len(scopes.Characters))
	byScopeIdx := make(map[string]int)

	// Index scopes by normalized account+name and name alone for matching.
	scopeByAccName := make(map[string]domain.CharacterScope)
	scopeByName := make(map[string]domain.CharacterScope)
	for _, sc := range scopes.Characters {
		if sc.IsHidden || hiddenSet[strings.ToLower(sc.Key)] {
			continue
		}
		nameLower := strings.ToLower(strings.TrimSpace(sc.Name))
		accLower := strings.ToLower(strings.TrimSpace(sc.AccountName))
		if accLower != "" {
			scopeByAccName[accLower+"|"+nameLower] = sc
		}
		if _, exists := scopeByName[nameLower]; !exists {
			scopeByName[nameLower] = sc
		}
	}

	for _, c := range parsed {
		if c.Name == "" {
			continue
		}
		nameLower := strings.ToLower(strings.TrimSpace(c.Name))
		accLower := strings.ToLower(strings.TrimSpace(c.AccountName))

		var matchedScope domain.CharacterScope
		var hasScope bool
		if accLower != "" {
			matchedScope, hasScope = scopeByAccName[accLower+"|"+nameLower]
		}
		if !hasScope {
			matchedScope, hasScope = scopeByName[nameLower]
		}

		if hasScope {
			c.Key = matchedScope.Key
			if c.Server == "" {
				c.Server = matchedScope.Server
			}
			if c.AccountName == "" {
				c.AccountName = matchedScope.AccountName
			}
		} else {
			srv := c.Server
			if srv == "" {
				srv = "Unknown"
			}
			c.Key = fmt.Sprintf("char:%s-%s", srv, c.Name)
		}

		if hiddenSet[strings.ToLower(c.Key)] {
			continue
		}
		if accLower != "" && hiddenSet["account:"+accLower] {
			continue
		}

		byScopeIdx[strings.ToLower(c.Key)] = len(result)
		result = append(result, c)
	}

	// Add discovered CharacterScopes that weren't in MundusAdvisor.lua yet ("names_only").
	for _, sc := range scopes.Characters {
		if sc.IsHidden || hiddenSet[strings.ToLower(sc.Key)] {
			continue
		}
		if sc.AccountName != "" && hiddenSet["account:"+strings.ToLower(sc.AccountName)] {
			continue
		}
		if _, exists := byScopeIdx[strings.ToLower(sc.Key)]; exists {
			continue
		}
		result = append(result, Character{
			Key:         sc.Key,
			Name:        sc.Name,
			AccountName: sc.AccountName,
			Server:      sc.Server,
			Companions:  BuildDefaultCompanions(),
			DataLevel:   DataLevelNamesOnly,
		})
	}

	return result
}

func attachPortrait(c *Character, portraits map[string]PortraitRef) {
	if ref, ok := portraits[c.Key]; ok {
		ref.RaceSlug = c.Race.Slug
		ref.Gender = c.Gender
		c.Portrait = ref
		return
	}
	c.Portrait = PortraitRef{
		Source:   PortraitSourceGenerated,
		RaceSlug: c.Race.Slug,
		Gender:   c.Gender,
	}
}

func attachTags(c *Character, tagsMap map[string]domain.CharacterTags) {
	if len(tagsMap) == 0 {
		return
	}
	entry, ok := tagsMap[c.Key]
	if !ok {
		for k, v := range tagsMap {
			if strings.EqualFold(k, c.Key) {
				entry = v
				ok = true
				break
			}
		}
	}
	if !ok {
		return
	}

	effective := profile.EffectiveCharacterTags(entry)
	if len(effective) > 0 {
		c.Tags = effective
		c.Role, c.Environment = tags.DeriveLegacyRoleEnv(effective)
	}
}
