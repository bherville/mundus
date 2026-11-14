package esovendors

import (
	"time"
)

// GetBaselineRotations returns baseline rotation data for all 5 vendors.
// Used when offline or as a fallback when the remote feed server has not yet published data.
func GetBaselineRotations() []VendorRotation {
	weekendStart := time.Date(2026, 11, 13, 0, 0, 0, 0, time.UTC)
	weekendEnd := time.Date(2026, 11, 16, 12, 0, 0, 0, time.UTC)
	tuesdayStart := time.Date(2026, 11, 10, 10, 0, 0, 0, time.UTC)
	tuesdayEnd := time.Date(2026, 11, 17, 10, 0, 0, 0, time.UTC)
	updatedAt := time.Date(2026, 11, 14, 0, 0, 0, 0, time.UTC)

	return []VendorRotation{
		{
			VendorID:   VendorGolden,
			RotationID: "2026-W46",
			StartTime:  weekendStart,
			EndTime:    weekendEnd,
			UpdatedAt:  updatedAt,
			SourceURL:  "https://benevolentbowd.ca/",
			Items: []VendorItem{
				{
					ID:           "deadly-strike-ring",
					Name:         "Ring of the Deadly Strike",
					Category:     "PvP Jewelry",
					SetName:      "Deadly Strike",
					WeightOrSlot: "Ring",
					BindType:     "Bind on Equip",
					Prices: []Price{
						{Amount: 250000, Currency: CurrencyGold},
						{Amount: 375000, Currency: CurrencyAlliancePoints},
					},
				},
				{
					ID:           "plaguebreak-ring",
					Name:         "Plaguebreak Ring",
					Category:     "PvP Jewelry",
					SetName:      "Plaguebreak",
					WeightOrSlot: "Ring",
					BindType:     "Bind on Equip",
					Prices: []Price{
						{Amount: 250000, Currency: CurrencyGold},
						{Amount: 375000, Currency: CurrencyAlliancePoints},
					},
				},
				{
					ID:           "rallying-cry-ring",
					Name:         "Rallying Cry Ring",
					Category:     "PvP Jewelry",
					SetName:      "Rallying Cry",
					WeightOrSlot: "Ring",
					BindType:     "Bind on Equip",
					Prices: []Price{
						{Amount: 250000, Currency: CurrencyGold},
						{Amount: 375000, Currency: CurrencyAlliancePoints},
					},
				},
				{
					ID:           "maras-balm-ring",
					Name:         "Mara's Balm Ring",
					Category:     "PvP Jewelry",
					SetName:      "Mara's Balm",
					WeightOrSlot: "Ring",
					BindType:     "Bind on Equip",
					Prices: []Price{
						{Amount: 250000, Currency: CurrencyGold},
						{Amount: 375000, Currency: CurrencyAlliancePoints},
					},
				},
				{
					ID:           "zaan-helm",
					Name:         "Zaan's Helm",
					Category:     "Monster Set",
					SetName:      "Zaan",
					WeightOrSlot: "Head",
					BindType:     "Bind on Pickup",
					Prices: []Price{
						{Amount: 100000, Currency: CurrencyGold},
						{Amount: 200000, Currency: CurrencyAlliancePoints},
					},
				},
				{
					ID:           "iceheart-shoulders",
					Name:         "Iceheart's Epaulets",
					Category:     "Monster Set",
					SetName:      "Iceheart",
					WeightOrSlot: "Shoulders",
					BindType:     "Bind on Pickup",
					Prices: []Price{
						{Amount: 100000, Currency: CurrencyGold},
						{Amount: 200000, Currency: CurrencyAlliancePoints},
					},
				},
			},
		},
		{
			VendorID:   VendorLuxury,
			RotationID: "2026-W46",
			StartTime:  weekendStart,
			EndTime:    weekendEnd,
			UpdatedAt:  updatedAt,
			SourceURL:  "https://benevolentbowd.ca/",
			Items: []VendorItem{
				{
					ID:           "azure-plasm-cage",
					Name:         "Azure Plasm Cage, Hanging",
					Category:     "Furnishing",
					WeightOrSlot: "Lighting",
					Prices: []Price{
						{Amount: 100000, Currency: CurrencyGold},
					},
				},
				{
					ID:           "breton-monument-mossy",
					Name:         "Breton Monument, Tall Mossy",
					Category:     "Furnishing",
					WeightOrSlot: "Structures",
					Prices: []Price{
						{Amount: 5000, Currency: CurrencyGold},
					},
				},
				{
					ID:           "coldharbour-column-skulls",
					Name:         "Coldharbour Column, Skulls",
					Category:     "Furnishing",
					WeightOrSlot: "Structures",
					Prices: []Price{
						{Amount: 15000, Currency: CurrencyGold},
					},
				},
				{
					ID:           "column-ossuary",
					Name:         "Column, Ossuary",
					Category:     "Furnishing",
					WeightOrSlot: "Structures",
					Prices: []Price{
						{Amount: 20000, Currency: CurrencyGold},
					},
				},
				{
					ID:           "mad-architect-medallion",
					Name:         "Mad Architect's Medallion, Diamond",
					Category:     "Furnishing",
					WeightOrSlot: "Ornamental",
					Prices: []Price{
						{Amount: 2500, Currency: CurrencyGold},
					},
				},
				{
					ID:           "coffin-granite",
					Name:         "Coffin, Granite",
					Category:     "Furnishing",
					WeightOrSlot: "Crypt",
					Prices: []Price{
						{Amount: 300, Currency: CurrencyGold},
					},
				},
			},
		},
		{
			VendorID:   VendorFilerOol,
			RotationID: "2026-W46",
			StartTime:  tuesdayStart,
			EndTime:    tuesdayEnd,
			UpdatedAt:  updatedAt,
			SourceURL:  "https://eso-hub.com/",
			Items: []VendorItem{
				{
					ID:       "lead-thrassian",
					Name:     "Lead: Thrassian Stranglers",
					Category: "Antiquity Lead",
					Prices: []Price{
						{Amount: 5000, Currency: CurrencyArchivalFortunes},
					},
				},
				{
					ID:       "style-malacath",
					Name:     "Bound Style Page: Malacath's Band",
					Category: "Style Page",
					Prices: []Price{
						{Amount: 15000, Currency: CurrencyArchivalFortunes},
					},
				},
				{
					ID:       "companion-gear-box",
					Name:     "Mystery Companion Equipment",
					Category: "Equipment Box",
					Prices: []Price{
						{Amount: 2500, Currency: CurrencyArchivalFortunes},
					},
				},
				{
					ID:       "vision-voucher",
					Name:     "Archive Challenge Vision Voucher",
					Category: "Consumable",
					Prices: []Price{
						{Amount: 1000, Currency: CurrencyArchivalFortunes},
					},
				},
			},
		},
		{
			VendorID:   VendorTelVar,
			RotationID: "2026-W46",
			StartTime:  tuesdayStart,
			EndTime:    tuesdayEnd,
			UpdatedAt:  updatedAt,
			SourceURL:  "https://eso-hub.com/",
			Items: []VendorItem{
				{
					ID:       "powerful-assault-box",
					Name:     "Powerful Assault Lockbox",
					Category: "Set Lockbox",
					SetName:  "Powerful Assault",
					Prices: []Price{
						{Amount: 10000, Currency: CurrencyTelVar},
					},
				},
				{
					ID:       "shield-breaker-box",
					Name:     "Shield Breaker Lockbox",
					Category: "Set Lockbox",
					SetName:  "Shield Breaker",
					Prices: []Price{
						{Amount: 8000, Currency: CurrencyTelVar},
					},
				},
				{
					ID:       "black-rose-box",
					Name:     "Black Rose Lockbox",
					Category: "Set Lockbox",
					SetName:  "Black Rose",
					Prices: []Price{
						{Amount: 8000, Currency: CurrencyTelVar},
					},
				},
				{
					ID:       "meritorious-service-box",
					Name:     "Meritorious Service Lockbox",
					Category: "Set Lockbox",
					SetName:  "Meritorious Service",
					Prices: []Price{
						{Amount: 10000, Currency: CurrencyTelVar},
					},
				},
			},
		},
		{
			VendorID:   VendorScript,
			RotationID: "2026-W46",
			StartTime:  tuesdayStart,
			EndTime:    tuesdayEnd,
			UpdatedAt:  updatedAt,
			SourceURL:  "https://eso-hub.com/",
			Items: []VendorItem{
				{
					ID:           "script-magic-damage",
					Name:         "Focus Script: Magic Damage",
					Category:     "Focus Script",
					WeightOrSlot: "Focus",
					Prices: []Price{
						{Amount: 10000, Currency: CurrencyGold},
					},
				},
				{
					ID:           "script-sages-remedy",
					Name:         "Signature Script: Sage's Remedy",
					Category:     "Signature Script",
					WeightOrSlot: "Signature",
					Prices: []Price{
						{Amount: 10000, Currency: CurrencyGold},
					},
				},
				{
					ID:           "script-minor-vuln",
					Name:         "Affix Script: Minor Vulnerability",
					Category:     "Affix Script",
					WeightOrSlot: "Affix",
					Prices: []Price{
						{Amount: 10000, Currency: CurrencyGold},
					},
				},
				{
					ID:       "grimoire-soul-touch",
					Name:     "Grimoire: Soul Touch",
					Category: "Grimoire",
					Prices: []Price{
						{Amount: 50000, Currency: CurrencyGold},
					},
				},
			},
		},
	}
}

// GetBaselineHistory returns baseline historical rotation records for a vendor.
func GetBaselineHistory(id VendorID) []VendorRotation {
	allCurrent := GetBaselineRotations()
	var current *VendorRotation
	for i := range allCurrent {
		if allCurrent[i].VendorID == id {
			current = &allCurrent[i]
			break
		}
	}

	previousWeekendStart := time.Date(2026, 11, 6, 0, 0, 0, 0, time.UTC)
	previousWeekendEnd := time.Date(2026, 11, 9, 12, 0, 0, 0, time.UTC)

	res := []VendorRotation{}
	if current != nil {
		res = append(res, *current)
	}

	if id == VendorGolden {
		res = append(res, VendorRotation{
			VendorID:   VendorGolden,
			RotationID: "2026-W45",
			StartTime:  previousWeekendStart,
			EndTime:    previousWeekendEnd,
			UpdatedAt:  time.Date(2026, 11, 7, 0, 0, 0, 0, time.UTC),
			SourceURL:  "https://benevolentbowd.ca/",
			Items: []VendorItem{
				{
					ID:           "valkyn-skoria-helm",
					Name:         "Valkyn Skoria's Helm",
					Category:     "Monster Set",
					SetName:      "Valkyn Skoria",
					WeightOrSlot: "Head",
					Prices: []Price{
						{Amount: 100000, Currency: CurrencyGold},
						{Amount: 200000, Currency: CurrencyAlliancePoints},
					},
				},
				{
					ID:           "briarheart-necklace",
					Name:         "Briarheart Necklace",
					Category:     "Overland Jewelry",
					SetName:      "Briarheart",
					WeightOrSlot: "Necklace",
					Prices: []Price{
						{Amount: 150000, Currency: CurrencyGold},
						{Amount: 250000, Currency: CurrencyAlliancePoints},
					},
				},
			},
		})
	}

	return res
}
