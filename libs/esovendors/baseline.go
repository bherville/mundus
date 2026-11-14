package esovendors

import (
	"fmt"
	"time"
)

func makePvPRing(id, name, setName, trait string) VendorItem {
	return VendorItem{
		ID:           id,
		Name:         fmt.Sprintf("%s (%s)", name, trait),
		Category:     "PvP Jewelry",
		SetName:      setName,
		WeightOrSlot: "Ring",
		BindType:     "Bind on Equip",
		Prices: []Price{
			{Amount: 250000, Currency: CurrencyGold},
			{Amount: 375000, Currency: CurrencyAlliancePoints},
		},
	}
}

// GetBaselineRotations returns baseline rotation data for all 5 vendors.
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
		// Whitestrake's Mayhem Cyrodiil Gold Rings
		makePvPRing("affliction-ring", "Affliction Ring", "Affliction", "Healthy"),
		makePvPRing("alessian-order-ring", "Alessian Order Ring", "Alessian Order", "Healthy"),
		makePvPRing("almalexias-mercy-ring", "Almalexia's Mercy Ring", "Almalexia's Mercy", "Arcane"),
		makePvPRing("arkays-charity-ring", "Arkay's Charity Ring", "Arkay's Charity", "Arcane"),
		makePvPRing("baan-dars-blessing-ring", "Baan Dar's Blessing Ring", "Baan Dar's Blessing", "Healthy"),
		makePvPRing("bastion-of-heartland-ring", "Bastion of the Heartland Ring", "Bastion of the Heartland", "Healthy"),
		makePvPRing("battalion-defender-ring", "Battalion Defender Ring", "Battalion Defender", "Healthy"),
		makePvPRing("battlefield-acrobat-ring", "Battlefield Acrobat Ring", "Battlefield Acrobat", "Robust"),
		makePvPRing("beckoning-steel-ring", "Beckoning Steel Ring", "Beckoning Steel", "Healthy"),
		makePvPRing("blackfeather-flight-ring", "Blackfeather Flight Ring", "Blackfeather Flight", "Healthy"),
		makePvPRing("blessing-potentates-ring", "Blessing of the Potentates Ring", "Blessing of the Potentates", "Healthy"),
		makePvPRing("blunted-blades-ring", "Blunted Blades Ring", "Blunted Blades", "Robust"),
		makePvPRing("buffer-swift-ring", "Buffer of the Swift Ring", "Buffer of the Swift", "Arcane"),
		makePvPRing("crest-of-cyrodiil-ring", "Crest of Cyrodiil Ring", "Crest of Cyrodiil", "Healthy"),
		makePvPRing("curse-eater-ring", "Curse Eater Ring", "Curse Eater", "Arcane"),
		makePvPRing("dark-convergence-ring", "Dark Convergence Ring", "Dark Convergence", "Arcane"),
		makePvPRing("deadly-strike-ring", "Deadly Strike Ring", "Deadly Strike", "Robust"),
		makePvPRing("desert-rose-ring", "Desert Rose Ring", "Desert Rose", "Arcane"),
		makePvPRing("eagle-eye-ring", "Eagle Eye Ring", "Eagle Eye", "Robust"),
		makePvPRing("elf-bane-ring", "Elf Bane Ring", "Elf Bane", "Healthy"),
		makePvPRing("enervating-aura-ring", "Enervating Aura Ring", "Enervating Aura", "Healthy"),
		makePvPRing("fasallas-guile-ring", "Fasalla's Guile Ring", "Fasalla's Guile", "Healthy"),
		makePvPRing("grace-ancients-ring", "Grace of the Ancients Ring", "Grace of the Ancients", "Arcane"),
		makePvPRing("hawks-eye-ring", "Hawk's Eye Ring", "Hawk's Eye", "Robust"),
		makePvPRing("hew-and-sunder-ring", "Hew and Sunder Ring", "Hew and Sunder", "Robust"),
		makePvPRing("hrothgars-chill-ring", "Hrothgar's Chill Ring", "Hrothgar's Chill", "Healthy"),
		makePvPRing("indomitable-fury-ring", "Indomitable Fury Ring", "Indomitable Fury", "Arcane"),
		makePvPRing("judgment-akatosh-ring", "Judgment of Akatosh Ring", "Judgment of Akatosh", "Healthy"),
		makePvPRing("kynes-kiss-ring", "Kyne's Kiss Ring", "Kyne's Kiss", "Robust"),
		makePvPRing("lamp-knights-art-ring", "Lamp Knight's Art Ring", "Lamp Knight's Art", "Robust"),
		makePvPRing("languor-peryite-ring", "Languor of Peryite Ring", "Languor of Peryite", "Arcane"),
		makePvPRing("lekis-focus-ring", "Leki's Focus Ring", "Leki's Focus", "Robust"),
		makePvPRing("light-of-cyrodiil-ring", "Light of Cyrodiil Ring", "Light of Cyrodiil", "Arcane"),
		makePvPRing("maras-balm-ring", "Mara's Balm Ring", "Mara's Balm", "Healthy"),
		makePvPRing("marksman-crest-ring", "Marksman's Crest Ring", "Marksman's Crest", "Robust"),
		makePvPRing("meatbag-catapult-ring", "Meatbag Catapult Ring", "Meatbag Catapult", "Healthy"),
		makePvPRing("morag-tong-ring", "Morag Tong Ring", "Morag Tong", "Robust"),
		makePvPRing("plaguebreak-ring", "Plaguebreak Ring", "Plaguebreak", "Robust"),
		makePvPRing("rallying-cry-ring", "Rallying Cry Ring", "Rallying Cry", "Arcane"),
		makePvPRing("robes-transmutation-ring", "Robes of Transmutation Ring", "Robes of Transmutation", "Arcane"),
		makePvPRing("shadowcheater-ring", "Shadowcheater Ring", "Shadowcheater", "Robust"),
		makePvPRing("shield-of-valiant-ring", "Shield of the Valiant Ring", "Shield of the Valiant", "Healthy"),
		makePvPRing("smugglers-ring", "Smuggler's Ring", "Smuggler's Last Stand", "Robust"),
		makePvPRing("spell-strategist-ring", "Spell Strategist Ring", "Spell Strategist", "Arcane"),
		makePvPRing("steadfast-hero-ring", "Steadfast Hero Ring", "Steadfast Hero", "Healthy"),
		makePvPRing("the-juggernaut-ring", "The Juggernaut Ring", "The Juggernaut", "Healthy"),
		makePvPRing("vicious-death-ring", "Vicious Death Ring", "Vicious Death", "Arcane"),
		makePvPRing("ward-of-cyrodiil-ring", "Ward of Cyrodiil Ring", "Ward of Cyrodiil", "Robust"),
		makePvPRing("wrath-of-imperium-ring", "Wrath of the Imperium Ring", "Wrath of the Imperium", "Arcane"),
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
