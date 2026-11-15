package esovendors

import (
	"fmt"
	"time"
)

func makePvPRing(id, name, setName, trait string, appearances int, lastSeen string, isDebut bool) VendorItem {
	item := VendorItem{
		ID:               id,
		Name:             fmt.Sprintf("%s (%s)", name, trait),
		Category:         "PvP Jewelry",
		SetName:          setName,
		WeightOrSlot:     "Ring",
		BindType:         "Bind on Equip",
		IsNewToVendor:    isDebut,
		TotalAppearances: appearances,
		LastSeenAt:       lastSeen,
		Prices: []Price{
			{Amount: 250000, Currency: CurrencyGold},
			{Amount: 375000, Currency: CurrencyAlliancePoints},
		},
	}
	if id == "lamp-knights-art-ring" {
		item.IsNewInEso = true
		item.ReleasePatch = "Update 44"
	} else if id == "shadowcheater-ring" {
		item.IsNewInEso = true
		item.ReleasePatch = "Update 43"
	}
	return item
}

// GetBaselineRotations returns baseline rotation data for all 6 vendors.
// Used when offline or as a fallback when the remote feed server has not yet published data.
func GetBaselineRotations() []VendorRotation {
	weekendStart := time.Date(2026, 11, 13, 0, 0, 0, 0, time.UTC)
	weekendEnd := time.Date(2026, 11, 16, 12, 0, 0, 0, time.UTC)
	tuesdayStart := time.Date(2026, 11, 10, 10, 0, 0, 0, time.UTC)
	tuesdayEnd := time.Date(2026, 11, 17, 10, 0, 0, 0, time.UTC)
	updatedAt := time.Date(2026, 11, 14, 0, 0, 0, 0, time.UTC)

	goldenItems := []VendorItem{
		// Monster sets
		{
			ID:               "zaan-helm",
			Name:             "Zaan's Helm",
			Category:         "Monster Set",
			SetName:          "Zaan",
			WeightOrSlot:     "Head",
			BindType:         "Bind on Pickup",
			IsNewToVendor:    false,
			TotalAppearances: 7,
			LastSeenAt:       "2024-04-19T00:00:00Z",
			Prices: []Price{
				{Amount: 100000, Currency: CurrencyGold},
				{Amount: 200000, Currency: CurrencyAlliancePoints},
			},
		},
		{
			ID:               "iceheart-shoulders",
			Name:             "Iceheart's Epaulets",
			Category:         "Monster Set",
			SetName:          "Iceheart",
			WeightOrSlot:     "Shoulders",
			BindType:         "Bind on Pickup",
			IsNewToVendor:    false,
			TotalAppearances: 9,
			LastSeenAt:       "2024-01-12T00:00:00Z",
			Prices: []Price{
				{Amount: 100000, Currency: CurrencyGold},
				{Amount: 200000, Currency: CurrencyAlliancePoints},
			},
		},
		// Whitestrake's Mayhem Cyrodiil Gold Rings
		makePvPRing("affliction-ring", "Affliction Ring", "Affliction", "Healthy", 8, "2024-01-26T00:00:00Z", false),
		makePvPRing("alessian-order-ring", "Alessian Order Ring", "Alessian Order", "Healthy", 7, "2023-07-28T00:00:00Z", false),
		makePvPRing("almalexias-mercy-ring", "Almalexia's Mercy Ring", "Almalexia's Mercy", "Arcane", 9, "2023-07-28T00:00:00Z", false),
		makePvPRing("arkays-charity-ring", "Arkay's Charity Ring", "Arkay's Charity", "Arcane", 6, "2023-07-28T00:00:00Z", false),
		makePvPRing("baan-dars-blessing-ring", "Baan Dar's Blessing Ring", "Baan Dar's Blessing", "Healthy", 8, "2023-07-28T00:00:00Z", false),
		makePvPRing("bastion-of-heartland-ring", "Bastion of the Heartland Ring", "Bastion of the Heartland", "Healthy", 7, "2024-01-26T00:00:00Z", false),
		makePvPRing("battalion-defender-ring", "Battalion Defender Ring", "Battalion Defender", "Healthy", 10, "2024-01-26T00:00:00Z", false),
		makePvPRing("battlefield-acrobat-ring", "Battlefield Acrobat Ring", "Battlefield Acrobat", "Robust", 9, "2024-01-26T00:00:00Z", false),
		makePvPRing("beckoning-steel-ring", "Beckoning Steel Ring", "Beckoning Steel", "Healthy", 7, "2023-07-28T00:00:00Z", false),
		makePvPRing("blackfeather-flight-ring", "Blackfeather Flight Ring", "Blackfeather Flight", "Healthy", 5, "2023-07-28T00:00:00Z", false),
		makePvPRing("blessing-potentates-ring", "Blessing of the Potentates Ring", "Blessing of the Potentates", "Healthy", 12, "2024-01-26T00:00:00Z", false),
		makePvPRing("blunted-blades-ring", "Blunted Blades Ring", "Blunted Blades", "Robust", 6, "2023-07-28T00:00:00Z", false),
		makePvPRing("buffer-swift-ring", "Buffer of the Swift Ring", "Buffer of the Swift", "Arcane", 10, "2024-01-26T00:00:00Z", false),
		makePvPRing("crest-of-cyrodiil-ring", "Crest of Cyrodiil Ring", "Crest of Cyrodiil", "Healthy", 9, "2023-07-28T00:00:00Z", false),
		makePvPRing("curse-eater-ring", "Curse Eater Ring", "Curse Eater", "Arcane", 8, "2023-07-28T00:00:00Z", false),
		makePvPRing("dark-convergence-ring", "Dark Convergence Ring", "Dark Convergence", "Arcane", 6, "2024-01-26T00:00:00Z", false),
		makePvPRing("deadly-strike-ring", "Deadly Strike Ring", "Deadly Strike", "Robust", 13, "2024-01-26T00:00:00Z", false),
		makePvPRing("desert-rose-ring", "Desert Rose Ring", "Desert Rose", "Arcane", 9, "2023-07-28T00:00:00Z", false),
		makePvPRing("eagle-eye-ring", "Eagle Eye Ring", "Eagle Eye", "Robust", 11, "2024-01-26T00:00:00Z", false),
		makePvPRing("elf-bane-ring", "Elf Bane Ring", "Elf Bane", "Healthy", 10, "2024-01-26T00:00:00Z", false),
		makePvPRing("enervating-aura-ring", "Enervating Aura Ring", "Enervating Aura", "Healthy", 5, "2023-07-28T00:00:00Z", false),
		makePvPRing("fasallas-guile-ring", "Fasalla's Guile Ring", "Fasalla's Guile", "Healthy", 8, "2023-07-28T00:00:00Z", false),
		makePvPRing("grace-ancients-ring", "Grace of the Ancients Ring", "Grace of the Ancients", "Arcane", 11, "2024-01-26T00:00:00Z", false),
		makePvPRing("hawks-eye-ring", "Hawk's Eye Ring", "Hawk's Eye", "Robust", 12, "2024-01-26T00:00:00Z", false),
		makePvPRing("hew-and-sunder-ring", "Hew and Sunder Ring", "Hew and Sunder", "Robust", 5, "2023-07-28T00:00:00Z", false),
		makePvPRing("hrothgars-chill-ring", "Hrothgar's Chill Ring", "Hrothgar's Chill", "Healthy", 6, "2024-01-26T00:00:00Z", false),
		makePvPRing("indomitable-fury-ring", "Indomitable Fury Ring", "Indomitable Fury", "Arcane", 7, "2023-07-28T00:00:00Z", false),
		makePvPRing("judgment-akatosh-ring", "Judgment of Akatosh Ring", "Judgment of Akatosh", "Healthy", 6, "2023-07-28T00:00:00Z", false),
		makePvPRing("kynes-kiss-ring", "Kyne's Kiss Ring", "Kyne's Kiss", "Robust", 8, "2023-07-28T00:00:00Z", false),
		makePvPRing("lamp-knights-art-ring", "Lamp Knight's Art Ring", "Lamp Knight's Art", "Robust", 1, "", true),
		makePvPRing("languor-peryite-ring", "Languor of Peryite Ring", "Languor of Peryite", "Arcane", 5, "2023-07-28T00:00:00Z", false),
		makePvPRing("lekis-focus-ring", "Leki's Focus Ring", "Leki's Focus", "Robust", 9, "2023-07-28T00:00:00Z", false),
		makePvPRing("light-of-cyrodiil-ring", "Light of Cyrodiil Ring", "Light of Cyrodiil", "Arcane", 10, "2024-01-26T00:00:00Z", false),
		makePvPRing("maras-balm-ring", "Mara's Balm Ring", "Mara's Balm", "Healthy", 6, "2024-01-26T00:00:00Z", false),
		makePvPRing("marksman-crest-ring", "Marksman's Crest Ring", "Marksman's Crest", "Robust", 11, "2024-01-26T00:00:00Z", false),
		makePvPRing("meatbag-catapult-ring", "Meatbag Catapult Ring", "Meatbag Catapult", "Healthy", 5, "2023-07-28T00:00:00Z", false),
		makePvPRing("morag-tong-ring", "Morag Tong Ring", "Morag Tong", "Robust", 10, "2024-01-26T00:00:00Z", false),
		makePvPRing("plaguebreak-ring", "Plaguebreak Ring", "Plaguebreak", "Robust", 7, "2024-01-26T00:00:00Z", false),
		makePvPRing("rallying-cry-ring", "Rallying Cry Ring", "Rallying Cry", "Arcane", 8, "2024-01-26T00:00:00Z", false),
		makePvPRing("robes-transmutation-ring", "Robes of Transmutation Ring", "Robes of Transmutation", "Arcane", 10, "2024-01-26T00:00:00Z", false),
		makePvPRing("shadowcheater-ring", "Shadowcheater Ring", "Shadowcheater", "Robust", 1, "", true),
		makePvPRing("shield-of-valiant-ring", "Shield of the Valiant Ring", "Shield of the Valiant", "Healthy", 9, "2023-07-28T00:00:00Z", false),
		makePvPRing("smugglers-ring", "Smuggler's Ring", "Smuggler's Last Stand", "Robust", 6, "2023-07-28T00:00:00Z", false),
		makePvPRing("spell-strategist-ring", "Spell Strategist Ring", "Spell Strategist", "Arcane", 9, "2024-01-26T00:00:00Z", false),
		makePvPRing("steadfast-hero-ring", "Steadfast Hero Ring", "Steadfast Hero", "Healthy", 7, "2023-07-28T00:00:00Z", false),
		makePvPRing("the-juggernaut-ring", "The Juggernaut Ring", "The Juggernaut", "Healthy", 8, "2023-07-28T00:00:00Z", false),
		makePvPRing("vicious-death-ring", "Vicious Death Ring", "Vicious Death", "Arcane", 12, "2024-01-26T00:00:00Z", false),
		makePvPRing("ward-of-cyrodiil-ring", "Ward of Cyrodiil Ring", "Ward of Cyrodiil", "Robust", 9, "2023-07-28T00:00:00Z", false),
		makePvPRing("wrath-of-imperium-ring", "Wrath of the Imperium Ring", "Wrath of the Imperium", "Arcane", 9, "2023-07-28T00:00:00Z", false),
	}

	return []VendorRotation{
		{
			VendorID:   VendorGolden,
			RotationID: "2026-W46",
			StartTime:  weekendStart,
			EndTime:    weekendEnd,
			UpdatedAt:  updatedAt,
			SourceURL:  "https://benevolentbowd.ca/",
			Items:      goldenItems,
		},
		{
			VendorID:   VendorGoldenAssistant,
			RotationID: "2026-W46",
			StartTime:  weekendStart,
			EndTime:    weekendEnd,
			UpdatedAt:  updatedAt,
			SourceURL:  "https://eso-hub.com/en/vendors/dalvin-lindres",
			Items: []VendorItem{
				{
					ID:               "afflicted-necklace",
					Name:             "Afflicted Necklace",
					Category:         "Cyrodiil Jewelry",
					SetName:          "Afflicted",
					WeightOrSlot:     "Necklace",
					BindType:         "Bind on Equip",
					IsNewToVendor:    false,
					TotalAppearances: 5,
					LastSeenAt:       "2024-02-16T00:00:00Z",
					Prices: []Price{
						{Amount: 375000, Currency: CurrencyAlliancePoints},
					},
				},
				{
					ID:               "alessian-necklace",
					Name:             "Alessian Necklace",
					Category:         "Cyrodiil Jewelry",
					SetName:          "Alessian",
					WeightOrSlot:     "Necklace",
					BindType:         "Bind on Equip",
					IsNewToVendor:    false,
					TotalAppearances: 4,
					LastSeenAt:       "2024-02-16T00:00:00Z",
					Prices: []Price{
						{Amount: 375000, Currency: CurrencyAlliancePoints},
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
					ID:               "azure-plasm-cage",
					Name:             "Azure Plasm Cage, Hanging",
					Category:         "Furnishing",
					WeightOrSlot:     "Lighting",
					IsNewToVendor:    false,
					TotalAppearances: 5,
					LastSeenAt:       "2023-11-17T00:00:00Z",
					Prices: []Price{
						{Amount: 100000, Currency: CurrencyGold},
					},
				},
				{
					ID:               "breton-monument-mossy",
					Name:             "Breton Monument, Tall Mossy",
					Category:         "Furnishing",
					WeightOrSlot:     "Structures",
					IsNewToVendor:    false,
					TotalAppearances: 6,
					LastSeenAt:       "2023-11-17T00:00:00Z",
					Prices: []Price{
						{Amount: 5000, Currency: CurrencyGold},
					},
				},
				{
					ID:               "coldharbour-column-skulls",
					Name:             "Coldharbour Column, Skulls",
					Category:         "Furnishing",
					WeightOrSlot:     "Structures",
					IsNewToVendor:    false,
					TotalAppearances: 5,
					LastSeenAt:       "2023-11-17T00:00:00Z",
					Prices: []Price{
						{Amount: 15000, Currency: CurrencyGold},
					},
				},
				{
					ID:               "column-ossuary",
					Name:             "Column, Ossuary",
					Category:         "Furnishing",
					WeightOrSlot:     "Structures",
					IsNewToVendor:    false,
					TotalAppearances: 8,
					LastSeenAt:       "2023-11-17T00:00:00Z",
					Prices: []Price{
						{Amount: 20000, Currency: CurrencyGold},
					},
				},
				{
					ID:               "mad-architect-medallion",
					Name:             "Mad Architect's Medallion, Diamond",
					Category:         "Furnishing",
					WeightOrSlot:     "Ornamental",
					IsNewToVendor:    false,
					TotalAppearances: 4,
					LastSeenAt:       "2023-11-17T00:00:00Z",
					Prices: []Price{
						{Amount: 2500, Currency: CurrencyGold},
					},
				},
				{
					ID:               "coffin-granite",
					Name:             "Coffin, Granite",
					Category:         "Furnishing",
					WeightOrSlot:     "Crypt",
					IsNewToVendor:    false,
					TotalAppearances: 9,
					LastSeenAt:       "2023-11-17T00:00:00Z",
					Prices: []Price{
						{Amount: 300, Currency: CurrencyGold},
					},
				},
				{
					ID:               "ossuary-altar-sacrificial",
					Name:             "Ossuary Altar, Sacrificial",
					Category:         "Furnishing",
					WeightOrSlot:     "Structures",
					IsNewToVendor:    true,
					TotalAppearances: 1,
					Prices: []Price{
						{Amount: 15000, Currency: CurrencyGold},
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
					ID:               "lead-thrassian",
					Name:             "Lead: Thrassian Stranglers",
					Category:         "Antiquity Lead",
					IsNewToVendor:    false,
					TotalAppearances: 10,
					LastSeenAt:       "2024-06-11T10:00:00Z",
					Prices: []Price{
						{Amount: 5000, Currency: CurrencyArchivalFortunes},
					},
				},
				{
					ID:               "style-moras-whispers",
					Name:             "Bound Style Page: Mora's Whispers Epaulets",
					Category:         "Style Page",
					IsNewToVendor:    true,
					TotalAppearances: 1,
					Prices: []Price{
						{Amount: 15000, Currency: CurrencyArchivalFortunes},
					},
				},
				{
					ID:               "style-malacath",
					Name:             "Bound Style Page: Malacath's Band",
					Category:         "Style Page",
					IsNewToVendor:    false,
					TotalAppearances: 5,
					LastSeenAt:       "2024-02-20T10:00:00Z",
					Prices: []Price{
						{Amount: 15000, Currency: CurrencyArchivalFortunes},
					},
				},
				{
					ID:               "companion-gear-box",
					Name:             "Mystery Companion Equipment",
					Category:         "Equipment Box",
					IsNewToVendor:    false,
					TotalAppearances: 49,
					LastSeenAt:       "2024-11-05T10:00:00Z",
					Prices: []Price{
						{Amount: 2500, Currency: CurrencyArchivalFortunes},
					},
				},
				{
					ID:               "vision-voucher",
					Name:             "Archive Challenge Vision Voucher",
					Category:         "Consumable",
					IsNewToVendor:    false,
					TotalAppearances: 49,
					LastSeenAt:       "2024-11-05T10:00:00Z",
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
					ID:               "powerful-assault-box",
					Name:             "Powerful Assault Lockbox",
					Category:         "Set Lockbox",
					SetName:          "Powerful Assault",
					IsNewToVendor:    false,
					TotalAppearances: 53,
					LastSeenAt:       "2024-11-05T10:00:00Z",
					Prices: []Price{
						{Amount: 10000, Currency: CurrencyTelVar},
					},
				},
				{
					ID:               "shield-breaker-box",
					Name:             "Shield Breaker Lockbox",
					Category:         "Set Lockbox",
					SetName:          "Shield Breaker",
					IsNewToVendor:    false,
					TotalAppearances: 53,
					LastSeenAt:       "2024-11-05T10:00:00Z",
					Prices: []Price{
						{Amount: 8000, Currency: CurrencyTelVar},
					},
				},
				{
					ID:               "black-rose-box",
					Name:             "Black Rose Lockbox",
					Category:         "Set Lockbox",
					SetName:          "Black Rose",
					IsNewToVendor:    false,
					TotalAppearances: 53,
					LastSeenAt:       "2024-11-05T10:00:00Z",
					Prices: []Price{
						{Amount: 8000, Currency: CurrencyTelVar},
					},
				},
				{
					ID:               "meritorious-service-box",
					Name:             "Meritorious Service Lockbox",
					Category:         "Set Lockbox",
					SetName:          "Meritorious Service",
					IsNewToVendor:    false,
					TotalAppearances: 53,
					LastSeenAt:       "2024-11-05T10:00:00Z",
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
					ID:               "script-magic-damage",
					Name:             "Focus Script: Magic Damage",
					Category:         "Focus Script",
					WeightOrSlot:     "Focus",
					IsNewToVendor:    false,
					TotalAppearances: 7,
					LastSeenAt:       "2024-10-22T10:00:00Z",
					Prices: []Price{
						{Amount: 10000, Currency: CurrencyGold},
					},
				},
				{
					ID:               "script-sages-remedy",
					Name:             "Signature Script: Sage's Remedy",
					Category:         "Signature Script",
					WeightOrSlot:     "Signature",
					IsNewToVendor:    false,
					TotalAppearances: 6,
					LastSeenAt:       "2024-10-15T10:00:00Z",
					Prices: []Price{
						{Amount: 10000, Currency: CurrencyGold},
					},
				},
				{
					ID:               "script-minor-vuln",
					Name:             "Affix Script: Minor Vulnerability",
					Category:         "Affix Script",
					WeightOrSlot:     "Affix",
					IsNewToVendor:    false,
					TotalAppearances: 8,
					LastSeenAt:       "2024-10-29T10:00:00Z",
					Prices: []Price{
						{Amount: 10000, Currency: CurrencyGold},
					},
				},
				{
					ID:               "grimoire-soul-touch",
					Name:             "Grimoire: Soul Touch",
					Category:         "Grimoire",
					IsNewToVendor:    false,
					TotalAppearances: 9,
					LastSeenAt:       "2024-10-08T10:00:00Z",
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
