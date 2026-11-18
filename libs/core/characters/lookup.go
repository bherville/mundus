package characters

import (
	"path"
	"strings"
)

const esoHubIconBaseURL = "https://eso-hub.com/storage/icons/"

var classLookup = map[int]NamedID{
	1:   {ID: 1, Name: "Dragonknight", Slug: "dragonknight"},
	2:   {ID: 2, Name: "Sorcerer", Slug: "sorcerer"},
	3:   {ID: 3, Name: "Nightblade", Slug: "nightblade"},
	4:   {ID: 4, Name: "Warden", Slug: "warden"},
	5:   {ID: 5, Name: "Necromancer", Slug: "necromancer"},
	6:   {ID: 6, Name: "Templar", Slug: "templar"},
	117: {ID: 117, Name: "Arcanist", Slug: "arcanist"},
}

type raceEntry struct {
	NamedID
	DefaultAllianceID int
}

var raceLookup = map[int]raceEntry{
	1:  {NamedID: NamedID{ID: 1, Name: "Breton", Slug: "breton"}, DefaultAllianceID: 1},
	2:  {NamedID: NamedID{ID: 2, Name: "Redguard", Slug: "redguard"}, DefaultAllianceID: 1},
	3:  {NamedID: NamedID{ID: 3, Name: "Orc", Slug: "orc"}, DefaultAllianceID: 1},
	4:  {NamedID: NamedID{ID: 4, Name: "Dark Elf", Slug: "dunmer"}, DefaultAllianceID: 2},
	5:  {NamedID: NamedID{ID: 5, Name: "Nord", Slug: "nord"}, DefaultAllianceID: 2},
	6:  {NamedID: NamedID{ID: 6, Name: "Argonian", Slug: "argonian"}, DefaultAllianceID: 2},
	7:  {NamedID: NamedID{ID: 7, Name: "High Elf", Slug: "altmer"}, DefaultAllianceID: 3},
	8:  {NamedID: NamedID{ID: 8, Name: "Wood Elf", Slug: "bosmer"}, DefaultAllianceID: 3},
	9:  {NamedID: NamedID{ID: 9, Name: "Khajiit", Slug: "khajiit"}, DefaultAllianceID: 3},
	10: {NamedID: NamedID{ID: 10, Name: "Imperial", Slug: "imperial"}, DefaultAllianceID: 0},
}

var allianceLookup = map[int]NamedID{
	1: {ID: 1, Name: "Daggerfall Covenant", Slug: "daggerfall-covenant"},
	2: {ID: 2, Name: "Ebonheart Pact", Slug: "ebonheart-pact"},
	3: {ID: 3, Name: "Aldmeri Dominion", Slug: "aldmeri-dominion"},
}

var qualityNames = map[int]string{
	0: "Trash",
	1: "Normal",
	2: "Fine",
	3: "Superior",
	4: "Epic",
	5: "Legendary",
}

type equipSlotMeta struct {
	Key  string
	Name string
}

// equipSlotLookup maps ESO EQUIP_SLOT_* numeric IDs to stable UI slot keys and display labels.
var equipSlotLookup = map[int]equipSlotMeta{
	0:  {Key: "head", Name: "Head"},
	1:  {Key: "neck", Name: "Neck"},
	2:  {Key: "chest", Name: "Chest"},
	3:  {Key: "shoulders", Name: "Shoulders"},
	4:  {Key: "main_hand", Name: "Main Hand"},
	5:  {Key: "off_hand", Name: "Off Hand"},
	6:  {Key: "waist", Name: "Waist"},
	8:  {Key: "legs", Name: "Legs"},
	9:  {Key: "feet", Name: "Feet"},
	10: {Key: "costume", Name: "Costume"},
	11: {Key: "ring1", Name: "Ring 1"},
	12: {Key: "ring2", Name: "Ring 2"},
	13: {Key: "poison", Name: "Poison"},
	14: {Key: "backup_poison", Name: "Backup Poison"},
	16: {Key: "hands", Name: "Hands"},
	20: {Key: "backup_main", Name: "Backup Main Hand"},
	21: {Key: "backup_off", Name: "Backup Off Hand"},
}

// ResolveClass resolves an ESO class ID and/or raw name into a canonical NamedID.
func ResolveClass(id int, rawName string) NamedID {
	clean := strings.TrimSpace(rawName)
	if entry, ok := classLookup[id]; ok {
		if clean != "" {
			entry.Name = clean
		}
		return entry
	}
	if clean != "" {
		slug := slugify(clean)
		for _, entry := range classLookup {
			if strings.EqualFold(entry.Name, clean) || entry.Slug == slug {
				res := entry
				res.Name = clean
				return res
			}
		}
		return NamedID{ID: id, Name: clean, Slug: slug}
	}
	return NamedID{ID: id}
}

// ResolveRace resolves an ESO race ID and/or raw name into a canonical NamedID and default alliance ID.
func ResolveRace(id int, rawName string) (NamedID, int) {
	clean := strings.TrimSpace(rawName)
	if entry, ok := raceLookup[id]; ok {
		res := entry.NamedID
		if clean != "" {
			res.Name = clean
		}
		return res, entry.DefaultAllianceID
	}
	if clean != "" {
		slug := normalizeRaceSlug(clean)
		for _, entry := range raceLookup {
			if strings.EqualFold(entry.Name, clean) || entry.Slug == slug {
				res := entry.NamedID
				res.Name = clean
				return res, entry.DefaultAllianceID
			}
		}
		return NamedID{ID: id, Name: clean, Slug: slug}, 0
	}
	return NamedID{ID: id}, 0
}

// ResolveAlliance resolves an ESO alliance ID and/or raw name into a canonical NamedID.
func ResolveAlliance(id int, rawName string) NamedID {
	clean := strings.TrimSpace(rawName)
	if entry, ok := allianceLookup[id]; ok {
		if clean != "" {
			entry.Name = clean
		}
		return entry
	}
	if clean != "" {
		slug := slugify(clean)
		for _, entry := range allianceLookup {
			if strings.EqualFold(entry.Name, clean) || entry.Slug == slug {
				res := entry
				res.Name = clean
				return res
			}
		}
		return NamedID{ID: id, Name: clean, Slug: slug}
	}
	return NamedID{ID: id}
}

// ResolveGender converts ESO gender constants (1=female, 2=male) or string values into "female"|"male"|"".
func ResolveGender(id int, raw string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "male", "m":
		return "male"
	case "female", "f":
		return "female"
	}
	// ESO GENDER_FEMALE = 1, GENDER_MALE = 2
	switch id {
	case 1:
		return "female"
	case 2:
		return "male"
	default:
		return ""
	}
}

// ResolveQualityName maps an ESO ITEM_QUALITY_* integer to a display name.
func ResolveQualityName(q int) string {
	if name, ok := qualityNames[q]; ok {
		return name
	}
	return "Normal"
}

// ResolveEquipSlot returns the canonical key and display name for an ESO EQUIP_SLOT_* index.
func ResolveEquipSlot(slot int, fallbackKey, fallbackName string) (string, string) {
	if meta, ok := equipSlotLookup[slot]; ok {
		key := meta.Key
		name := meta.Name
		if strings.TrimSpace(fallbackName) != "" {
			name = strings.TrimSpace(fallbackName)
		}
		return key, name
	}
	key := strings.TrimSpace(fallbackKey)
	if key == "" {
		key = "slot_" + itoa(slot)
	}
	name := strings.TrimSpace(fallbackName)
	if name == "" {
		name = "Slot " + itoa(slot)
	}
	return key, name
}

// ResolveIconURL converts an in-game ESO texture path (e.g. "/esoui/art/icons/gear_altmer_heavy_chest_a.dds")
// into a remote PNG URL hosted on eso-hub.com (covered by the remote_media privacy service).
func ResolveIconURL(esoIconPath string) string {
	trimmed := strings.TrimSpace(esoIconPath)
	if trimmed == "" {
		return ""
	}
	if strings.HasPrefix(trimmed, "https://") || strings.HasPrefix(trimmed, "http://") {
		return trimmed
	}
	norm := strings.ReplaceAll(trimmed, `\`, "/")
	base := path.Base(norm)
	if base == "" || base == "." || base == "/" {
		return ""
	}
	lower := strings.ToLower(base)
	if strings.HasSuffix(lower, ".dds") {
		base = base[:len(base)-4] + ".png"
	} else if !strings.Contains(base, ".") {
		base += ".png"
	}
	return esoHubIconBaseURL + strings.ToLower(base)
}

type companionMeta struct {
	DefID         int
	CollectibleID int
	Slug          string
	Name          string
	Title         string
	Class         string
	Chapter       string
	Icon          string
}

var companionCatalog = []companionMeta{
	{
		DefID:         1,
		CollectibleID: 9245,
		Slug:          "bastian-hallix",
		Name:          "Bastian Hallix",
		Title:         "Imperial Dragonknight",
		Class:         "Dragonknight",
		Chapter:       "Blackwood",
		Icon:          "/esoui/art/icons/companion_bastian_01.dds",
	},
	{
		DefID:         2,
		CollectibleID: 9353,
		Slug:          "mirri-elendis",
		Name:          "Mirri Elendis",
		Title:         "Dark Elf Nightblade",
		Class:         "Nightblade",
		Chapter:       "Blackwood",
		Icon:          "/esoui/art/icons/companion_mirri_01.dds",
	},
	{
		DefID:         5,
		CollectibleID: 9911,
		Slug:          "ember",
		Name:          "Ember",
		Title:         "Khajiit Sorcerer",
		Class:         "Sorcerer",
		Chapter:       "High Isle",
		Icon:          "/esoui/art/icons/companion_ember_01.dds",
	},
	{
		DefID:         6,
		CollectibleID: 9912,
		Slug:          "isobel-veloise",
		Name:          "Isobel Veloise",
		Title:         "Breton Templar",
		Class:         "Templar",
		Chapter:       "High Isle",
		Icon:          "/esoui/art/icons/companion_isobel_01.dds",
	},
	{
		DefID:         8,
		CollectibleID: 11113,
		Slug:          "sharp-as-night",
		Name:          "Sharp-as-Night",
		Title:         "Argonian Warden",
		Class:         "Warden",
		Chapter:       "Necrom",
		Icon:          "/esoui/art/icons/companion_sharp_01.dds",
	},
	{
		DefID:         9,
		CollectibleID: 11114,
		Slug:          "azandar-al-cybiades",
		Name:          "Azandar al-Cybiades",
		Title:         "Redguard Arcanist",
		Class:         "Arcanist",
		Chapter:       "Necrom",
		Icon:          "/esoui/art/icons/companion_azandar_01.dds",
	},
	{
		DefID:         12,
		CollectibleID: 12172,
		Slug:          "tanlorin",
		Name:          "Tanlorin",
		Title:         "High Elf Dragonknight",
		Class:         "Dragonknight",
		Chapter:       "Update 44",
		Icon:          "/esoui/art/icons/companion_tanlorin_01.dds",
	},
	{
		DefID:         13,
		CollectibleID: 12173,
		Slug:          "zerith-var",
		Name:          "Zerith-var",
		Title:         "Khajiit Necromancer",
		Class:         "Necromancer",
		Chapter:       "Update 44",
		Icon:          "/esoui/art/icons/companion_zerith_01.dds",
	},
}

// CanonicalCompanionRoster returns the baseline list of ESO companions with Unlocked=false.
func CanonicalCompanionRoster() []CompanionStatus {
	roster := make([]CompanionStatus, 0, len(companionCatalog))
	for _, meta := range companionCatalog {
		roster = append(roster, CompanionStatus{
			DefID:         meta.DefID,
			CollectibleID: meta.CollectibleID,
			Slug:          meta.Slug,
			Name:          meta.Name,
			Title:         meta.Title,
			Class:         meta.Class,
			Chapter:       meta.Chapter,
			Icon:          meta.Icon,
			IconURL:       ResolveIconURL(meta.Icon),
		})
	}
	return roster
}

// BuildDefaultCompanions returns an unscanned CharacterCompanions payload seeded with the canonical roster.
func BuildDefaultCompanions() CharacterCompanions {
	roster := CanonicalCompanionRoster()
	return CharacterCompanions{
		Scanned:    false,
		TotalCount: len(roster),
		Roster:     roster,
	}
}

// ResolveCompanion matches a companion by definition ID, collectible ID, or name/slug against the catalog.
func ResolveCompanion(defID, collectibleID int, rawName string) (CompanionStatus, bool) {
	clean := strings.TrimSpace(rawName)
	slug := slugify(clean)
	for _, meta := range companionCatalog {
		if (defID > 0 && meta.DefID == defID) ||
			(collectibleID > 0 && meta.CollectibleID == collectibleID) ||
			(clean != "" && (strings.EqualFold(meta.Name, clean) || meta.Slug == slug || strings.HasPrefix(strings.ToLower(clean), strings.ToLower(meta.Name)))) {
			return CompanionStatus{
				DefID:         meta.DefID,
				CollectibleID: meta.CollectibleID,
				Slug:          meta.Slug,
				Name:          meta.Name,
				Title:         meta.Title,
				Class:         meta.Class,
				Chapter:       meta.Chapter,
				Icon:          meta.Icon,
				IconURL:       ResolveIconURL(meta.Icon),
			}, true
		}
	}
	if clean == "" {
		return CompanionStatus{}, false
	}
	return CompanionStatus{
		DefID:         defID,
		CollectibleID: collectibleID,
		Slug:          slug,
		Name:          clean,
	}, false
}

// IsCompanionCollectible returns true if collectibleID or category belongs to an ESO companion.
func IsCompanionCollectible(collectibleID int, category string) bool {
	if collectibleID > 0 {
		for _, meta := range companionCatalog {
			if meta.CollectibleID == collectibleID {
				return true
			}
		}
	}
	lowerCat := strings.ToLower(strings.TrimSpace(category))
	return strings.Contains(lowerCat, "companion")
}

var weaponSubTypeLookup = map[int]string{
	1:  "Axe",
	2:  "Mace",
	3:  "Sword",
	4:  "Greatsword",
	5:  "Battle Axe",
	6:  "Maul",
	8:  "Bow",
	9:  "Restoration Staff",
	11: "Dagger",
	12: "Inferno Staff",
	13: "Ice Staff",
	14: "Shield",
	15: "Lightning Staff",
}

// ResolveGearTypeAndWeight resolves normalized Weight ("Light"|"Medium"|"Heavy"),
// ItemType ("Armor"|"Jewelry"|"Weapon"|"Shield"), and SubType from explicit Lua fields
// or fallback inference from slotKey, item name, and icon texture path.
func ResolveGearTypeAndWeight(
	slotKey string,
	rawArmorType int,
	rawWeight string,
	rawItemType int,
	rawItemTypeStr string,
	rawWeaponType int,
	rawSubType string,
	name string,
	icon string,
) (weight string, itemType string, subType string) {
	subType = strings.TrimSpace(rawSubType)
	lowerName := strings.ToLower(strings.TrimSpace(name))
	lowerIcon := strings.ToLower(strings.TrimSpace(icon))
	lowerWeight := strings.ToLower(strings.TrimSpace(rawWeight))
	lowerItemType := strings.ToLower(strings.TrimSpace(rawItemTypeStr))
	lowerSub := strings.ToLower(subType)

	// 1. Resolve Weight ("Light" | "Medium" | "Heavy")
	switch rawArmorType {
	case 1:
		weight = "Light"
	case 2:
		weight = "Medium"
	case 3:
		weight = "Heavy"
	}
	if weight == "" {
		switch {
		case strings.Contains(lowerWeight, "light") || strings.Contains(lowerSub, "light"):
			weight = "Light"
		case strings.Contains(lowerWeight, "medium") || strings.Contains(lowerSub, "medium"):
			weight = "Medium"
		case strings.Contains(lowerWeight, "heavy") || strings.Contains(lowerSub, "heavy"):
			weight = "Heavy"
		}
	}

	// 2. Determine Jewelry slots first (ESO tags jewelry with ITEMTYPE_ARMOR and ARMORTYPE_NONE)
	switch slotKey {
	case "neck":
		itemType = "Jewelry"
		if subType == "" {
			subType = "Necklace"
		}
		return "", itemType, subType
	case "ring1", "ring2":
		itemType = "Jewelry"
		if subType == "" {
			subType = "Ring"
		}
		return "", itemType, subType
	}

	// 3. Explicit item type from Lua
	switch {
	case lowerItemType == "jewelry":
		itemType = "Jewelry"
	case lowerItemType == "shield" || rawWeaponType == 14 || strings.Contains(lowerSub, "shield"):
		itemType = "Shield"
		if subType == "" {
			subType = "Shield"
		}
	case lowerItemType == "weapon" || rawItemType == 1 || rawWeaponType > 0:
		itemType = "Weapon"
	case lowerItemType == "armor" || rawItemType == 2 || weight != "":
		itemType = "Armor"
	}

	// 4. Weapon subtype from ESO WEAPONTYPE_* constant
	if rawWeaponType > 0 && subType == "" {
		if wt, ok := weaponSubTypeLookup[rawWeaponType]; ok {
			subType = wt
		}
	}

	// 5. Infer ItemType from slotKey when still empty
	switch slotKey {
	case "head", "shoulders", "chest", "hands", "waist", "legs", "feet":
		if itemType == "" {
			itemType = "Armor"
		}
	case "main_hand", "off_hand", "backup_main", "backup_off":
		if itemType == "" {
			if strings.Contains(lowerName, "shield") || strings.Contains(lowerIcon, "shield") {
				itemType = "Shield"
				if subType == "" {
					subType = "Shield"
				}
			} else {
				itemType = "Weapon"
			}
		}
	}

	// 6. Infer armor weight from item name or ESO icon path if still missing
	if itemType == "Armor" && weight == "" {
		switch {
		case strings.Contains(lowerIcon, "_light_") ||
			strings.Contains(lowerName, "light ") ||
			containsAnyWord(lowerName, "shoes", "gloves", "sash", "breeches", "robe", "jerkin", "epaulets", "hat"):
			weight = "Light"
		case strings.Contains(lowerIcon, "_medium_") ||
			strings.Contains(lowerName, "medium ") ||
			containsAnyWord(lowerName, "boots", "bracers", "belt", "guards", "jack", "arm cops", "helmet"):
			weight = "Medium"
		case strings.Contains(lowerIcon, "_heavy_") ||
			strings.Contains(lowerName, "heavy ") ||
			containsAnyWord(lowerName, "sabatons", "gauntlets", "girdle", "greaves", "cuirass", "pauldrons", "pauldron", "helm"):
			weight = "Heavy"
		}
	}

	// 7. Infer weapon subtype from name/icon when missing
	if (itemType == "Weapon" || itemType == "Shield") && subType == "" {
		switch {
		case itemType == "Shield" || strings.Contains(lowerName, "shield"):
			itemType = "Shield"
			subType = "Shield"
		case strings.Contains(lowerName, "restoration") || strings.Contains(lowerName, "healing staff"):
			subType = "Restoration Staff"
		case strings.Contains(lowerName, "inferno") || strings.Contains(lowerName, "flame staff"):
			subType = "Inferno Staff"
		case strings.Contains(lowerName, "ice staff") || strings.Contains(lowerName, "frost staff"):
			subType = "Ice Staff"
		case strings.Contains(lowerName, "lightning") || strings.Contains(lowerName, "shock staff"):
			subType = "Lightning Staff"
		case strings.Contains(lowerName, "staff"):
			subType = "Staff"
		case strings.Contains(lowerName, "bow"):
			subType = "Bow"
		case strings.Contains(lowerName, "greatsword"):
			subType = "Greatsword"
		case strings.Contains(lowerName, "battle axe"):
			subType = "Battle Axe"
		case strings.Contains(lowerName, "maul"):
			subType = "Maul"
		case strings.Contains(lowerName, "dagger"):
			subType = "Dagger"
		case strings.Contains(lowerName, "sword"):
			subType = "Sword"
		case strings.Contains(lowerName, "axe"):
			subType = "Axe"
		case strings.Contains(lowerName, "mace"):
			subType = "Mace"
		}
	}

	if itemType == "Armor" && subType == "" {
		if weight != "" {
			subType = weight + " Armor"
		} else {
			subType = "Armor"
		}
	}
	if itemType == "Weapon" && subType == "" {
		subType = "Weapon"
	}

	return weight, itemType, subType
}

func containsAnyWord(haystack string, terms ...string) bool {
	if haystack == "" {
		return false
	}
	for _, term := range terms {
		if strings.Contains(haystack, term) {
			return true
		}
	}
	return false
}

func normalizeRaceSlug(raw string) string {
	s := slugify(raw)
	switch s {
	case "high-elf", "altmer":
		return "altmer"
	case "dark-elf", "dunmer":
		return "dunmer"
	case "wood-elf", "bosmer":
		return "bosmer"
	case "orsimer", "orc":
		return "orc"
	default:
		return s
	}
}

func slugify(s string) string {
	s = strings.ToLower(strings.TrimSpace(s))
	s = strings.ReplaceAll(s, "_", "-")
	s = strings.ReplaceAll(s, " ", "-")
	return s
}

func itoa(v int) string {
	if v == 0 {
		return "0"
	}
	neg := v < 0
	if neg {
		v = -v
	}
	var buf [20]byte
	i := len(buf)
	for v > 0 {
		i--
		buf[i] = byte('0' + v%10)
		v /= 10
	}
	if neg {
		i--
		buf[i] = '-'
	}
	return string(buf[i:])
}
