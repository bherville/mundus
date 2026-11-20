package esovendors

import "time"

// VendorID identifies one of the special rotating Elder Scrolls Online vendors.
type VendorID string

const (
	VendorGolden          VendorID = "golden_vendor"
	VendorGoldenAssistant VendorID = "golden_assistant"
	VendorLuxury          VendorID = "luxury_furnisher"
	VendorFilerOol        VendorID = "filer_ool"
	VendorTelVar          VendorID = "tel_var_merchant"
	VendorScript          VendorID = "script_vendor"
)

// AllVendorIDs lists all supported weekly rotating vendors in canonical order.
var AllVendorIDs = []VendorID{
	VendorGolden,
	VendorGoldenAssistant,
	VendorLuxury,
	VendorFilerOol,
	VendorTelVar,
	VendorScript,
}

// CurrencyType denotes the in-game currency required to purchase an item.
type CurrencyType string

const (
	CurrencyGold             CurrencyType = "gold"
	CurrencyAlliancePoints   CurrencyType = "alliance_points"
	CurrencyTelVar           CurrencyType = "tel_var"
	CurrencyArchivalFortunes CurrencyType = "archival_fortunes"
)

// Price represents an item purchase price with amount and currency.
type Price struct {
	Amount   int          `json:"amount"`
	Currency CurrencyType `json:"currency"`
}

// OwnershipStatus indicates whether and how an item is owned or collected by the player.
type OwnershipStatus struct {
	Status string `json:"status"`           // "unowned", "collected", "in_inventory", "learned", "owned"
	Source string `json:"source,omitempty"` // "Inventory Insight", "Character Knowledge", "Item Set Browser", "Manual"
	Detail string `json:"detail,omitempty"` // e.g. "Bank", "Stickerbook", "Character: Valen"
}

// VendorItem represents a single item available from a weekly vendor.
type VendorItem struct {
	ID               string   `json:"id"`
	Name             string   `json:"name"`
	Category         string   `json:"category"` // e.g. "Monster Set", "Overland Jewelry", "Furnishing", "Lead", "Script"
	SetName          string   `json:"set_name,omitempty"`
	WeightOrSlot     string   `json:"slot,omitempty"` // "Head", "Shoulders", "Ring", "Necklace", "Affix", etc.
	BindType         string   `json:"bind_type,omitempty"`
	Quality          string   `json:"quality,omitempty"`
	Prices           []Price  `json:"prices"`
	IconURL          string   `json:"icon_url,omitempty"`
	ItemURL          string   `json:"item_url,omitempty"`
	Notes            string   `json:"notes,omitempty"`
	Description      string   `json:"description,omitempty"`
	Bonuses          []string `json:"bonuses,omitempty"`
	Dimensions       string   `json:"dimensions,omitempty"`
	SourceInfo       string   `json:"source_info,omitempty"`
	ArmorType        string   `json:"armor_type,omitempty"`
	IsNewToVendor    bool     `json:"is_new_to_vendor,omitempty"`
	TotalAppearances int      `json:"total_appearances,omitempty"`
	LastSeenAt       string   `json:"last_seen_at,omitempty"`
	IsNewInEso       bool     `json:"is_new_in_eso,omitempty"`
	ReleasePatch     string   `json:"release_patch,omitempty"`
}

// VendorItemDetails represents extended tooltip information from ESO-Hub.
type VendorItemDetails struct {
	ItemURL     string   `json:"item_url"`
	Name        string   `json:"name"`
	Quality     string   `json:"quality,omitempty"`
	BindType    string   `json:"bind_type,omitempty"`
	Category    string   `json:"category,omitempty"`
	SetName     string   `json:"set_name,omitempty"`
	Slot        string   `json:"slot,omitempty"`
	ArmorType   string   `json:"armor_type,omitempty"`
	Description string   `json:"description,omitempty"`
	Bonuses     []string `json:"bonuses,omitempty"`
	Dimensions  string   `json:"dimensions,omitempty"`
	SourceInfo  string   `json:"source_info,omitempty"`
	IconURL     string   `json:"icon_url,omitempty"`
	UpdatedAt   string   `json:"updated_at"`
}

// VendorRotation contains the inventory and validity window for a vendor during a specific cycle.
type VendorRotation struct {
	VendorID   VendorID     `json:"vendor_id"`
	RotationID string       `json:"rotation_id"` // e.g. "2026-W46"
	StartTime  time.Time    `json:"start_time"`
	EndTime    time.Time    `json:"end_time"`
	Items      []VendorItem `json:"items"`
	SourceURL  string       `json:"source_url,omitempty"`
	UpdatedAt  time.Time    `json:"updated_at"`
}

// VendorScheduleType indicates whether a vendor is present on weekends or rotates on Tuesday.
type VendorScheduleType string

const (
	ScheduleWeekend VendorScheduleType = "weekend"
	ScheduleTuesday VendorScheduleType = "tuesday"
)

// VendorMetadata provides static identity, location, and description information.
type VendorMetadata struct {
	ID           VendorID           `json:"id"`
	Name         string             `json:"name"`
	Title        string             `json:"title"`
	Location     string             `json:"location"`
	Zone         string             `json:"zone"`
	Schedule     VendorScheduleType `json:"schedule"`
	Currencies   []CurrencyType     `json:"currencies"`
	Description  string             `json:"description"`
}

// GetMetadata returns static metadata for the specified vendor.
func GetMetadata(id VendorID) VendorMetadata {
	switch id {
	case VendorGolden:
		return VendorMetadata{
			ID:          VendorGolden,
			Name:        "Adhazabi Aba-daro",
			Title:       "The Golden",
			Location:    "Alliance Border Gates",
			Zone:        "Cyrodiil",
			Schedule:    ScheduleWeekend,
			Currencies:  []CurrencyType{CurrencyGold, CurrencyAlliancePoints},
			Description: "Appears on weekends selling Golden monster set helms/shoulders and CP160 gold jewelry.",
		}
	case VendorGoldenAssistant:
		return VendorMetadata{
			ID:          VendorGoldenAssistant,
			Name:        "Dalvin Lindres",
			Title:       "The Golden's Assistant",
			Location:    "Alliance Border Gates",
			Zone:        "Cyrodiil",
			Schedule:    ScheduleWeekend,
			Currencies:  []CurrencyType{CurrencyGold, CurrencyAlliancePoints},
			Description: "Accompanies The Golden during Cyrodiil overflow rotations, selling additional CP160 gold PvP jewelry.",
		}
	case VendorLuxury:
		return VendorMetadata{
			ID:          VendorLuxury,
			Name:        "Zanil Theran",
			Title:       "Luxury Furnisher",
			Location:    "Cicero's Food & General Goods (Hollow City) / Belkarth Festival Grounds (Craglorn)",
			Zone:        "Coldharbour / Craglorn",
			Schedule:    ScheduleWeekend,
			Currencies:  []CurrencyType{CurrencyGold},
			Description: "Appears on weekends selling exclusive luxury home furnishings, flora, and statues.",
		}
	case VendorFilerOol:
		return VendorMetadata{
			ID:          VendorFilerOol,
			Name:        "Filer Ool",
			Title:       "Archival Fortune Merchant",
			Location:    "Infinite Archive Index",
			Zone:        "Apocrypha",
			Schedule:    ScheduleTuesday,
			Currencies:  []CurrencyType{CurrencyArchivalFortunes},
			Description: "Rotates weekly on Tuesday offering antiquity leads, class scripts, style pages, and companion gear.",
		}
	case VendorTelVar:
		return VendorMetadata{
			ID:          VendorTelVar,
			Name:        "Tel Var Equipment Merchant",
			Title:       "Tel Var Merchant",
			Location:    "Alliance Sewer Bases",
			Zone:        "Imperial City Sewers",
			Schedule:    ScheduleTuesday,
			Currencies:  []CurrencyType{CurrencyTelVar},
			Description: "Rotates weekly on Tuesday selling powerful Imperial City set lockboxes and rare materials.",
		}
	case VendorScript:
		return VendorMetadata{
			ID:          VendorScript,
			Name:        "Chronicler Firandil",
			Title:       "Scholarium Script Merchant",
			Location:    "The Scholarium",
			Zone:        "Eyevea",
			Schedule:    ScheduleTuesday,
			Currencies:  []CurrencyType{CurrencyGold},
			Description: "Rotates weekly on Tuesday selling Grimoires and Scribing scripts (Focus, Signature, Affix).",
		}
	default:
		return VendorMetadata{
			ID:       id,
			Name:     string(id),
			Schedule: ScheduleTuesday,
		}
	}
}

// AllMetadata returns the metadata for all 5 vendors.
func AllMetadata() []VendorMetadata {
	res := make([]VendorMetadata, len(AllVendorIDs))
	for i, id := range AllVendorIDs {
		res[i] = GetMetadata(id)
	}
	return res
}
