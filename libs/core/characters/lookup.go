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
