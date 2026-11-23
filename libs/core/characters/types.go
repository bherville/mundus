package characters

import "time"

// DataLevel indicates how much detail is available for a character.
const (
	DataLevelFull      = "full"
	DataLevelBasic     = "basic"
	DataLevelNamesOnly = "names_only"
)

// PortraitSource indicates where a character's active portrait comes from.
const (
	PortraitSourceManual    = "manual"
	PortraitSourceAuto      = "auto"
	PortraitSourceGenerated = "generated"
	PortraitSourceEmblem    = "emblem"
)

// Character Role constants (single-select, empty = None).
const (
	RoleNone   = ""
	RoleDPS    = "dps"
	RoleHealer = "healer"
	RoleTank   = "tank"
)

// Character Environment constants (single-select, empty = None).
const (
	EnvironmentNone = ""
	EnvironmentPvE  = "pve"
	EnvironmentPvP  = "pvp"
)

// NamedID pairs a numeric ESO game ID with a display name and stable slug.
type NamedID struct {
	ID   int    `json:"id,omitempty"`
	Name string `json:"name,omitempty"`
	Slug string `json:"slug,omitempty"`
}

// EquippedItem represents an item worn in a specific equipment slot.
type EquippedItem struct {
	Slot        int    `json:"slot"`
	SlotKey     string `json:"slot_key"`
	SlotName    string `json:"slot_name"`
	Name        string `json:"name"`
	Link        string `json:"link,omitempty"`
	ItemID      int    `json:"item_id,omitempty"`
	Quality     int    `json:"quality"`
	QualityName string `json:"quality_name,omitempty"`
	Trait       string `json:"trait,omitempty"`
	SetName     string `json:"set_name,omitempty"`
	Weight      string `json:"weight,omitempty"`    // "Light" | "Medium" | "Heavy" | ""
	ItemType    string `json:"item_type,omitempty"` // "Armor" | "Jewelry" | "Weapon" | "Shield" | ""
	SubType     string `json:"sub_type,omitempty"`  // e.g. "Heavy Armor", "Ring", "Restoration Staff"
	Level       int    `json:"level,omitempty"`
	CP          int    `json:"cp,omitempty"`
	Enchant     string `json:"enchant,omitempty"`
	Condition   int    `json:"condition,omitempty"`
	Icon        string `json:"icon,omitempty"`
	IconURL     string `json:"icon_url,omitempty"`
}

// CompanionStatus represents a single ESO companion's unlock state, active flag, and equipped gear.
type CompanionStatus struct {
	DefID           int            `json:"def_id,omitempty"`
	CollectibleID   int            `json:"collectible_id,omitempty"`
	Slug            string         `json:"slug"`
	Name            string         `json:"name"`
	Title           string         `json:"title,omitempty"`
	Class           string         `json:"class,omitempty"`
	Chapter         string         `json:"chapter,omitempty"`
	Unlocked        bool           `json:"unlocked"`
	AccountUnlocked bool           `json:"account_unlocked,omitempty"`
	IsActive        bool           `json:"is_active"`
	Level           int            `json:"level,omitempty"`
	Rapport         int            `json:"rapport,omitempty"`
	Icon            string         `json:"icon,omitempty"`
	IconURL         string         `json:"icon_url,omitempty"`
	Equipment       []EquippedItem `json:"equipment,omitempty"`
}

// CharacterCompanions summarizes the active companion, per-character unlock roster, and active gear.
type CharacterCompanions struct {
	ActiveID        int               `json:"active_id,omitempty"`
	ActiveSlug      string            `json:"active_slug,omitempty"`
	ActiveName      string            `json:"active_name,omitempty"`
	Scanned         bool              `json:"scanned"`
	UnlockedCount   int               `json:"unlocked_count"`
	TotalCount      int               `json:"total_count"`
	Roster          []CompanionStatus `json:"roster,omitempty"`
	ActiveEquipment []EquippedItem    `json:"active_equipment,omitempty"`
}

// CollectibleEntry describes an active cosmetic collectible on a character.
type CollectibleEntry struct {
	Category string `json:"category"`
	ID       int    `json:"id,omitempty"`
	Name     string `json:"name"`
	Icon     string `json:"icon,omitempty"`
	IconURL  string `json:"icon_url,omitempty"`
}

// OutfitInfo describes the currently equipped outfit slot.
type OutfitInfo struct {
	Index int    `json:"index"`
	Name  string `json:"name,omitempty"`
}

// Appearance holds a character's active cosmetic collectibles and outfit.
type Appearance struct {
	Outfit *OutfitInfo                 `json:"outfit,omitempty"`
	Active map[string]CollectibleEntry `json:"active,omitempty"`
}

// PortraitRef identifies the resolved portrait source and optional thumbnail data URL.
type PortraitRef struct {
	Source    string    `json:"source"` // "manual" | "auto" | "generated"
	RaceSlug  string    `json:"race_slug,omitempty"`
	Gender    string    `json:"gender,omitempty"`
	UpdatedAt time.Time `json:"updated_at,omitempty"`
	DataURL   string    `json:"data_url,omitempty"`
}

// Character represents a merged ESO character profile for the showcase UI and CLI.
type Character struct {
	Key            string         `json:"key"`
	ID             string         `json:"id,omitempty"`
	Name           string         `json:"name"`
	AccountName    string         `json:"account_name,omitempty"`
	Server         string         `json:"server,omitempty"`
	Zone           string         `json:"zone,omitempty"`
	Race           NamedID        `json:"race"`
	Gender         string         `json:"gender,omitempty"` // "male" | "female" | ""
	Alliance       NamedID        `json:"alliance"`
	Class          NamedID        `json:"class"`
	Level          int            `json:"level"`
	ChampionPoints int            `json:"champion_points"`
	ChampionEarned int            `json:"champion_earned,omitempty"`
	ChampionSpent  int            `json:"champion_spent,omitempty"`
	Attributes     map[string]int `json:"attributes,omitempty"`
	Stats          map[string]int `json:"stats,omitempty"`
	Equipment          []EquippedItem      `json:"equipment,omitempty"`
	Appearance         Appearance          `json:"appearance"`
	ActiveMount        *CollectibleEntry   `json:"active_mount,omitempty"`
	ActiveNonCombatPet *CollectibleEntry   `json:"active_non_combat_pet,omitempty"`
	Companions         CharacterCompanions `json:"companions"`
	Portrait       PortraitRef         `json:"portrait"`
	Tags           []string            `json:"tags,omitempty"`
	Role           string              `json:"role,omitempty"`
	Environment    string              `json:"environment,omitempty"`
	ScannedAt      time.Time           `json:"scanned_at,omitempty"`
	DataLevel      string              `json:"data_level"`
}

// TagUpdateResult describes the result of updating a character's tags,
// including resolved profile link metadata and whether optional automatic profile switching applied a saved profile.
type TagUpdateResult struct {
	Character           Character `json:"character"`
	MatchedProfileID    string    `json:"matched_profile_id,omitempty"`
	MatchedProfileName  string    `json:"matched_profile_name,omitempty"`
	LinkSource          string    `json:"link_source,omitempty"`
	SwitchedProfileID   string    `json:"switched_profile_id,omitempty"`
	SwitchedProfileName string    `json:"switched_profile_name,omitempty"`
	AutoSwitchSkipped   string    `json:"auto_switch_skipped,omitempty"`
	AutoSwitchError     string    `json:"auto_switch_error,omitempty"`
}

// ScreenshotInfo describes a candidate screenshot file found in ESO's Screenshots directory.
type ScreenshotInfo struct {
	Name      string    `json:"name"`
	Path      string    `json:"path"`
	ModTime   time.Time `json:"mod_time"`
	SizeBytes int64     `json:"size_bytes"`
}

// CaptureMarker represents the latest portrait capture request written by Mundus Advisor.
type CaptureMarker struct {
	CharID      string `json:"char_id"`
	CharName    string `json:"char_name,omitempty"`
	AccountName string `json:"account_name,omitempty"`
	RequestedAt int64  `json:"requested_at"`
	Mode        string `json:"mode,omitempty"` // "off" | "hotkey" | "login"
	Seq         int64  `json:"seq"`
}

// CaptureStatus summarizes the current portrait auto-capture configuration and state.
type CaptureStatus struct {
	AddonCaptureMode    string         `json:"addon_capture_mode"` // "off" | "hotkey" | "login" | "unknown"
	AutoPortraitEnabled bool           `json:"auto_portrait_enabled"`
	ScreenshotsDir      string         `json:"screenshots_dir,omitempty"`
	LastMarker          *CaptureMarker `json:"last_marker,omitempty"`
	LastMatchedKey      string         `json:"last_matched_key,omitempty"`
	LastMatchedAt       time.Time      `json:"last_matched_at,omitempty"`
}

// ShowcaseStatus reports environment readiness for the Character Showcase.
type ShowcaseStatus struct {
	AdvisorInstalled         bool          `json:"advisor_installed"`
	CharactersModuleDetected bool          `json:"characters_module_detected"`
	SavedVariablesFound      bool          `json:"saved_variables_found"`
	SavedVariablesPath       string        `json:"saved_variables_path,omitempty"`
	Capture                  CaptureStatus `json:"capture"`
}
