package characters

import (
	"os"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"gitlab.com/bherville/mundus/libs/core/esoparse"
)

// ParsedSavedVars holds the character showcase data extracted from MundusAdvisor.lua.
type ParsedSavedVars struct {
	CharactersModuleDetected bool
	AddonCaptureMode         string
	LastMarker               *CaptureMarker
	Characters               []Character
}

type parsedCacheEntry struct {
	path    string
	modTime int64
	size    int64
	result  ParsedSavedVars
}

// Parser parses MundusAdvisor.lua with mtime/size caching.
type Parser struct {
	mu    sync.Mutex
	cache map[string]parsedCacheEntry
}

// NewParser creates a new cached SavedVariables parser for characters.
func NewParser() *Parser {
	return &Parser{
		cache: make(map[string]parsedCacheEntry),
	}
}

// ParseFile parses MundusAdvisor.lua at filePath, returning cached output if unmodified.
func (p *Parser) ParseFile(filePath string) (ParsedSavedVars, error) {
	info, err := os.Stat(filePath)
	if err != nil {
		return ParsedSavedVars{}, err
	}

	p.mu.Lock()
	if cached, ok := p.cache[filePath]; ok && cached.modTime == info.ModTime().UnixNano() && cached.size == info.Size() {
		p.mu.Unlock()
		return cloneParsedSavedVars(cached.result), nil
	}
	p.mu.Unlock()

	tables, err := esoparse.ParseSavedVariablesFile(filePath)
	if err != nil {
		return ParsedSavedVars{}, err
	}

	parsed := parseSavedVarsTables(tables)

	p.mu.Lock()
	p.cache[filePath] = parsedCacheEntry{
		path:    filePath,
		modTime: info.ModTime().UnixNano(),
		size:    info.Size(),
		result:  parsed,
	}
	p.mu.Unlock()

	return cloneParsedSavedVars(parsed), nil
}

func cloneParsedSavedVars(in ParsedSavedVars) ParsedSavedVars {
	out := in
	if in.LastMarker != nil {
		m := *in.LastMarker
		out.LastMarker = &m
	}
	out.Characters = make([]Character, len(in.Characters))
	for i, c := range in.Characters {
		out.Characters[i] = cloneCharacter(c)
	}
	return out
}

func cloneCharacter(c Character) Character {
	out := c
	if c.Attributes != nil {
		out.Attributes = make(map[string]int, len(c.Attributes))
		for k, v := range c.Attributes {
			out.Attributes[k] = v
		}
	}
	if c.Stats != nil {
		out.Stats = make(map[string]int, len(c.Stats))
		for k, v := range c.Stats {
			out.Stats[k] = v
		}
	}
	if c.Equipment != nil {
		out.Equipment = make([]EquippedItem, len(c.Equipment))
		copy(out.Equipment, c.Equipment)
	}
	if c.Appearance.Outfit != nil {
		o := *c.Appearance.Outfit
		out.Appearance.Outfit = &o
	}
	if c.Appearance.Active != nil {
		out.Appearance.Active = make(map[string]CollectibleEntry, len(c.Appearance.Active))
		for k, v := range c.Appearance.Active {
			out.Appearance.Active[k] = v
		}
	}
	if c.ActiveMount != nil {
		m := *c.ActiveMount
		out.ActiveMount = &m
	}
	if c.ActiveNonCombatPet != nil {
		p := *c.ActiveNonCombatPet
		out.ActiveNonCombatPet = &p
	}
	if c.Companions.Roster != nil {
		out.Companions.Roster = make([]CompanionStatus, len(c.Companions.Roster))
		for i, comp := range c.Companions.Roster {
			compCopy := comp
			if comp.Equipment != nil {
				compCopy.Equipment = make([]EquippedItem, len(comp.Equipment))
				copy(compCopy.Equipment, comp.Equipment)
			}
			out.Companions.Roster[i] = compCopy
		}
	}
	if c.Companions.ActiveEquipment != nil {
		out.Companions.ActiveEquipment = make([]EquippedItem, len(c.Companions.ActiveEquipment))
		copy(out.Companions.ActiveEquipment, c.Companions.ActiveEquipment)
	}
	return out
}

func parseSavedVarsTables(tables map[string]*esoparse.LuaTable) ParsedSavedVars {
	res := ParsedSavedVars{
		AddonCaptureMode: "unknown",
	}

	byIdentity := make(map[string]*Character)
	accountCompanionCollectibles := make(map[string]map[int]bool)
	accountCompanionCache := make(map[string]map[string]cachedCompanionEntry)

	var moduleContainers []*esoparse.LuaTable
	for _, root := range tables {
		findModuleContainers(root, &moduleContainers, 0)
	}

	// First pass: parse inventory module for fallback knownCharacters & worn items.
	for _, modulesTbl := range moduleContainers {
		invMod := modulesTbl.GetTable("inventory")
		if invMod == nil {
			continue
		}
		invData := invMod.GetTable("data")
		if invData == nil {
			continue
		}
		parseInventoryModuleFallback(invData, byIdentity, accountCompanionCollectibles)
	}

	// Second pass: parse dedicated characters module (overrides/enriches fallback).
	for _, modulesTbl := range moduleContainers {
		charMod := modulesTbl.GetTable("characters")
		if charMod == nil {
			continue
		}
		res.CharactersModuleDetected = true
		charData := charMod.GetTable("data")
		if charData == nil {
			continue
		}
		if mode, ok := charData.GetString("portraitCaptureMode"); ok && mode != "" {
			res.AddonCaptureMode = strings.ToLower(strings.TrimSpace(mode))
		}
		if markerTbl := charData.GetTable("portrait"); markerTbl != nil {
			if m := parseCaptureMarker(markerTbl); m != nil {
				if res.LastMarker == nil || m.Seq >= res.LastMarker.Seq {
					res.LastMarker = m
				}
			}
		}
		parseCharactersModuleData(charData, byIdentity, accountCompanionCollectibles, accountCompanionCache)
	}

	// Collect any companion gear/level scanned on any character into the account-wide cache.
	// Only unlocked or active companions on a character may contribute to the account cache.
	for _, c := range byIdentity {
		var charScannedAt int64
		if !c.ScannedAt.IsZero() {
			charScannedAt = c.ScannedAt.Unix()
		}
		for _, entry := range c.Companions.Roster {
			if !entry.Unlocked && !entry.IsActive {
				continue
			}
			mergeCompanionCacheEntry(accountCompanionCache, c.AccountName, entry, charScannedAt)
		}
		if len(c.Companions.ActiveEquipment) > 0 && (c.Companions.ActiveID > 0 || c.Companions.ActiveName != "") {
			resolved, ok := ResolveCompanion(c.Companions.ActiveID, 0, c.Companions.ActiveName)
			if !ok && c.Companions.ActiveSlug != "" {
				resolved.Slug = c.Companions.ActiveSlug
			}
			resolved.Unlocked = true
			resolved.IsActive = true
			resolved.Equipment = c.Companions.ActiveEquipment
			mergeCompanionCacheEntry(accountCompanionCache, c.AccountName, resolved, charScannedAt)
		}
	}

	res.Characters = make([]Character, 0, len(byIdentity))
	for _, c := range byIdentity {
		if len(c.Equipment) > 1 {
			sort.Slice(c.Equipment, func(i, j int) bool {
				return c.Equipment[i].Slot < c.Equipment[j].Slot
			})
		}
		accLower := strings.ToLower(strings.TrimSpace(c.AccountName))
		finalizeCharacterCompanions(c, accountCompanionCollectibles[accLower], accountCompanionCache[accLower])
		res.Characters = append(res.Characters, *c)
	}

	sort.Slice(res.Characters, func(i, j int) bool {
		if res.Characters[i].AccountName != res.Characters[j].AccountName {
			return res.Characters[i].AccountName < res.Characters[j].AccountName
		}
		return res.Characters[i].Name < res.Characters[j].Name
	})

	return res
}

func findModuleContainers(tbl *esoparse.LuaTable, out *[]*esoparse.LuaTable, depth int) {
	if tbl == nil || depth > 5 {
		return
	}
	if modTbl := tbl.GetTable("modules"); modTbl != nil {
		*out = append(*out, modTbl)
	}
	for _, entry := range tbl.Entries {
		if entry.Value.Kind != esoparse.LuaTableKind {
			continue
		}
		key := entry.Key.String()
		if key == "modules" || key == "data" || key == "accounts" || key == "characters" || key == "banks" {
			continue
		}
		findModuleContainers(entry.Value.Table(), out, depth+1)
	}
}

func charIdentityKey(accountName, charID, charName string) string {
	acc := strings.ToLower(strings.TrimSpace(accountName))
	if id := strings.TrimSpace(charID); id != "" && id != "default" && len(id) > 6 {
		return acc + "|id:" + id
	}
	return acc + "|name:" + strings.ToLower(esoparse.CleanCharacterName(charName))
}

func upsertIdentity(byIdentity map[string]*Character, accountName, charID, charName string) *Character {
	cleanName := esoparse.CleanCharacterName(charName)
	idKey := charIdentityKey(accountName, charID, cleanName)
	if existing, ok := byIdentity[idKey]; ok {
		return existing
	}
	// Fallback match by account+name when one source lacked a long character ID.
	accLower := strings.ToLower(strings.TrimSpace(accountName))
	nameLower := strings.ToLower(cleanName)
	if nameLower != "" {
		for _, c := range byIdentity {
			if strings.ToLower(c.AccountName) == accLower && strings.ToLower(c.Name) == nameLower {
				return c
			}
		}
	}
	c := &Character{
		ID:          charID,
		Name:        cleanName,
		AccountName: accountName,
		DataLevel:   DataLevelNamesOnly,
	}
	byIdentity[idKey] = c
	return c
}

func parseInventoryModuleFallback(
	invData *esoparse.LuaTable,
	byIdentity map[string]*Character,
	accountCompanionCollectibles map[string]map[int]bool,
) {
	accountsTbl := invData.GetTable("accounts")
	if accountsTbl == nil {
		return
	}
	for _, accEntry := range accountsTbl.Entries {
		if accEntry.Value.Kind != esoparse.LuaTableKind {
			continue
		}
		accountName := accEntry.Key.String()
		acctTbl := accEntry.Value.Table()

		collectCompanionCollectiblesFromAccount(acctTbl, accountName, accountCompanionCollectibles)

		if knownTbl := acctTbl.GetTable("knownCharacters"); knownTbl != nil {
			parseKnownCharactersTable(knownTbl, accountName, byIdentity)
		}

		if charsTbl := acctTbl.GetTable("characters"); charsTbl != nil {
			for _, cEntry := range charsTbl.Entries {
				if cEntry.Value.Kind != esoparse.LuaTableKind {
					continue
				}
				ct := cEntry.Value.Table()
				name, _ := ct.GetString("name")
				name = esoparse.CleanCharacterName(name)
				if name == "" {
					continue
				}
				idVal, _ := ct.GetString("id")
				if idVal == "" {
					idVal = cEntry.Key.String()
				}
				c := upsertIdentity(byIdentity, accountName, idVal, name)
				if ts, ok := ct.GetInt("scannedAt"); ok && ts > 0 && c.ScannedAt.IsZero() {
					c.ScannedAt = time.Unix(ts, 0).UTC()
				}
				if bagsTbl := ct.GetTable("bags"); bagsTbl != nil {
					if wornTbl := bagsTbl.GetTable("worn"); wornTbl != nil {
						if itemsTbl := wornTbl.GetTable("items"); itemsTbl != nil && len(c.Equipment) == 0 {
							for _, itemEntry := range itemsTbl.Entries {
								if itemEntry.Value.Kind != esoparse.LuaTableKind {
									continue
								}
								item := parseEquipmentEntry(itemEntry.Key.String(), itemEntry.Value.Table())
								if item.Name != "" {
									c.Equipment = append(c.Equipment, item)
								}
							}
						}
					}
					if compWornTbl := bagsTbl.GetTable("companion_worn"); compWornTbl != nil {
						if itemsTbl := compWornTbl.GetTable("items"); itemsTbl != nil && len(c.Companions.ActiveEquipment) == 0 {
							for _, itemEntry := range itemsTbl.Entries {
								if itemEntry.Value.Kind != esoparse.LuaTableKind {
									continue
								}
								item := parseEquipmentEntry(itemEntry.Key.String(), itemEntry.Value.Table())
								if item.Name != "" {
									c.Companions.ActiveEquipment = append(c.Companions.ActiveEquipment, item)
								}
							}
						}
					}
				}
				if c.DataLevel == DataLevelNamesOnly {
					c.DataLevel = DataLevelBasic
				}
			}
		}
	}
}

func parseKnownCharactersTable(knownTbl *esoparse.LuaTable, accountName string, byIdentity map[string]*Character) {
	for _, kEntry := range knownTbl.Entries {
		if kEntry.Value.Kind != esoparse.LuaTableKind {
			continue
		}
		kt := kEntry.Value.Table()
		name, _ := kt.GetString("name")
		name = esoparse.CleanCharacterName(name)
		if name == "" {
			continue
		}
		idVal := kt.Get("id").String()
		if idVal == "" {
			idVal = kEntry.Key.String()
		}
		c := upsertIdentity(byIdentity, accountName, idVal, name)
		if c.ID == "" {
			c.ID = idVal
		}
		if srv, ok := kt.GetString("server"); ok && srv != "" && c.Server == "" {
			c.Server = srv
		}
		if lvl, ok := kt.GetInt("level"); ok && lvl > 0 && c.Level == 0 {
			c.Level = int(lvl)
		}
		if zone, ok := kt.GetString("zone"); ok && zone != "" && c.Zone == "" {
			c.Zone = zone
		}
		if ts, ok := kt.GetInt("scannedAt"); ok && ts > 0 && c.ScannedAt.IsZero() {
			c.ScannedAt = time.Unix(ts, 0).UTC()
		}
		if c.Class.Name == "" {
			for _, clsKey := range []string{"class", "classId", "className"} {
				if clsVal := kt.Get(clsKey); !clsVal.IsNil() {
					cid, cname := parseNamedOrScalar(clsVal)
					resolved := ResolveClass(cid, cname)
					if resolved.Name != "" {
						c.Class = resolved
						break
					}
				}
			}
		}
		var defaultAlliance int
		if c.Race.Slug == "" {
			for _, raceKey := range []string{"race", "raceId"} {
				if raceVal := kt.Get(raceKey); !raceVal.IsNil() {
					rid, rname := parseNamedOrScalar(raceVal)
					resolved, defAll := ResolveRace(rid, rname)
					if resolved.Slug != "" {
						c.Race = resolved
						defaultAlliance = defAll
						break
					}
				}
			}
		}
		if c.Gender == "" {
			genderVal := kt.Get("gender")
			if genderVal.Kind == esoparse.LuaNumber {
				c.Gender = ResolveGender(int(genderVal.Int()), "")
			} else if !genderVal.IsNil() {
				c.Gender = ResolveGender(0, genderVal.String())
			}
		}
		if c.Alliance.Slug == "" {
			for _, allKey := range []string{"alliance", "allianceId"} {
				if allVal := kt.Get(allKey); !allVal.IsNil() {
					aid, aname := parseNamedOrScalar(allVal)
					resolved := ResolveAlliance(aid, aname)
					if resolved.Slug != "" {
						c.Alliance = resolved
						break
					}
				}
			}
			if c.Alliance.Slug == "" && defaultAlliance > 0 {
				c.Alliance = ResolveAlliance(defaultAlliance, "")
			}
		}
		if c.DataLevel == DataLevelNamesOnly {
			c.DataLevel = DataLevelBasic
		}
	}
}

func parseCharactersModuleData(
	charData *esoparse.LuaTable,
	byIdentity map[string]*Character,
	accountCompanionCollectibles map[string]map[int]bool,
	accountCompanionCache map[string]map[string]cachedCompanionEntry,
) {
	accountsTbl := charData.GetTable("accounts")
	if accountsTbl == nil {
		return
	}
	for _, accEntry := range accountsTbl.Entries {
		if accEntry.Value.Kind != esoparse.LuaTableKind {
			continue
		}
		accountName := accEntry.Key.String()
		acctTbl := accEntry.Value.Table()
		collectCompanionCollectiblesFromAccount(acctTbl, accountName, accountCompanionCollectibles)
		if compCacheTbl := acctTbl.GetTable("companions"); compCacheTbl != nil {
			for _, e := range compCacheTbl.Entries {
				if e.Value.Kind != esoparse.LuaTableKind {
					continue
				}
				entryTbl := e.Value.Table()
				if unlockedVal := entryTbl.Get("unlocked"); unlockedVal.Kind == esoparse.LuaBool && !unlockedVal.BoolVal {
					continue
				}
				entry := parseCompanionEntry(e.Key.String(), entryTbl)
				scannedAt, _ := entryTbl.GetInt("scannedAt")
				mergeCompanionCacheEntry(accountCompanionCache, accountName, entry, scannedAt)
			}
		}
		if knownTbl := acctTbl.GetTable("knownCharacters"); knownTbl != nil {
			parseKnownCharactersTable(knownTbl, accountName, byIdentity)
		}
		charsTbl := acctTbl.GetTable("characters")
		if charsTbl == nil {
			continue
		}
		for _, cEntry := range charsTbl.Entries {
			if cEntry.Value.Kind != esoparse.LuaTableKind {
				continue
			}
			ct := cEntry.Value.Table()
			name, _ := ct.GetString("name")
			name = esoparse.CleanCharacterName(name)
			if name == "" {
				continue
			}
			idVal, _ := ct.GetString("id")
			if idVal == "" {
				idVal = cEntry.Key.String()
			}
			c := upsertIdentity(byIdentity, accountName, idVal, name)
			c.ID = idVal
			c.Name = name
			c.AccountName = accountName
			c.DataLevel = DataLevelFull

			if ts, ok := ct.GetInt("scannedAt"); ok && ts > 0 {
				c.ScannedAt = time.Unix(ts, 0).UTC()
			}
			if srv, ok := ct.GetString("server"); ok && srv != "" {
				c.Server = srv
			}
			if zone, ok := ct.GetString("zone"); ok && zone != "" {
				c.Zone = zone
			}
			if lvl, ok := ct.GetInt("level"); ok && lvl > 0 {
				c.Level = int(lvl)
			}

			// Race (table {id, name} or scalar)
			raceID, raceName := parseNamedOrScalar(ct.Get("race"))
			resolvedRace, defaultAlliance := ResolveRace(raceID, raceName)
			c.Race = resolvedRace

			// Gender (number 1/2 or string)
			genderVal := ct.Get("gender")
			if genderVal.Kind == esoparse.LuaNumber {
				c.Gender = ResolveGender(int(genderVal.Int()), "")
			} else if !genderVal.IsNil() {
				c.Gender = ResolveGender(0, genderVal.String())
			}

			// Alliance
			allianceID, allianceName := parseNamedOrScalar(ct.Get("alliance"))
			if allianceID == 0 && allianceName == "" && defaultAlliance > 0 {
				allianceID = defaultAlliance
			}
			c.Alliance = ResolveAlliance(allianceID, allianceName)

			// Class
			classID, className := parseNamedOrScalar(ct.Get("class"))
			if classID == 0 && className == "" {
				classID, className = parseNamedOrScalar(ct.Get("className"))
			}
			c.Class = ResolveClass(classID, className)

			// Champion points (table {earned, spent} or scalar)
			cpVal := ct.Get("championPoints")
			if cpVal.Kind == esoparse.LuaTableKind {
				cpTbl := cpVal.Table()
				if earned, ok := cpTbl.GetInt("earned"); ok {
					c.ChampionEarned = int(earned)
					c.ChampionPoints = int(earned)
				}
				if spent, ok := cpTbl.GetInt("spent"); ok {
					c.ChampionSpent = int(spent)
					if c.ChampionPoints == 0 {
						c.ChampionPoints = int(spent)
					}
				}
			} else if cpVal.Kind == esoparse.LuaNumber {
				c.ChampionPoints = int(cpVal.Int())
				c.ChampionEarned = c.ChampionPoints
			}

			// Attributes
			if attrTbl := ct.GetTable("attributes"); attrTbl != nil {
				c.Attributes = make(map[string]int, len(attrTbl.Entries))
				for _, e := range attrTbl.Entries {
					if e.Value.Kind == esoparse.LuaNumber {
						c.Attributes[e.Key.String()] = int(e.Value.Int())
					}
				}
			}

			// Stats
			if statsTbl := ct.GetTable("stats"); statsTbl != nil {
				c.Stats = make(map[string]int, len(statsTbl.Entries))
				for _, e := range statsTbl.Entries {
					if e.Value.Kind == esoparse.LuaNumber {
						c.Stats[e.Key.String()] = int(e.Value.Int())
					}
				}
			}

			// Equipment
			if eqTbl := ct.GetTable("equipment"); eqTbl != nil {
				c.Equipment = parseEquipmentTable(eqTbl)
			}

			// Appearance
			if appTbl := ct.GetTable("appearance"); appTbl != nil {
				c.Appearance = parseAppearance(appTbl)
			}

			// Active Mount & Non-Combat Pet (top-level takes precedence over appearance.active aliases)
			c.ActiveMount = extractActiveCollectible(
				ct,
				&c.Appearance,
				"mount",
				[]string{"activeMount", "active_mount", "mount"},
				[]string{"mount", "activemount", "active_mount"},
			)
			c.ActiveNonCombatPet = extractActiveCollectible(
				ct,
				&c.Appearance,
				"non_combat_pet",
				[]string{"activeNonCombatPet", "active_non_combat_pet", "nonCombatPet", "non_combat_pet", "vanityPet", "vanity_pet", "activePet", "pet"},
				[]string{"non_combat_pet", "noncombatpet", "activenoncombatpet", "active_non_combat_pet", "vanity_pet", "vanitypet", "pet", "activepet"},
			)

			// Companions
			if compTbl := ct.GetTable("companions"); compTbl != nil {
				c.Companions = parseCharacterCompanions(compTbl, c.Companions.ActiveEquipment)
			}
		}
	}
}

func parseNamedOrScalar(v esoparse.LuaValue) (int, string) {
	if v.IsNil() {
		return 0, ""
	}
	switch v.Kind {
	case esoparse.LuaNumber:
		return int(v.Int()), ""
	case esoparse.LuaString:
		return 0, esoparse.CleanCharacterName(v.String())
	case esoparse.LuaTableKind:
		t := v.Table()
		id := 0
		if n, ok := t.GetInt("id"); ok {
			id = int(n)
		}
		name, _ := t.GetString("name")
		return id, esoparse.CleanCharacterName(name)
	default:
		return 0, ""
	}
}

func parseEquipmentTable(eqTbl *esoparse.LuaTable) []EquippedItem {
	if eqTbl == nil {
		return nil
	}
	items := make([]EquippedItem, 0, len(eqTbl.Entries))
	for _, e := range eqTbl.Entries {
		if e.Value.Kind != esoparse.LuaTableKind {
			continue
		}
		item := parseEquipmentEntry(e.Key.String(), e.Value.Table())
		if item.Name != "" {
			items = append(items, item)
		}
	}
	sort.Slice(items, func(i, j int) bool {
		return items[i].Slot < items[j].Slot
	})
	return items
}

func parseEquipmentEntry(rawKey string, tbl *esoparse.LuaTable) EquippedItem {
	slot := -1
	if s, ok := tbl.GetInt("slot"); ok {
		slot = int(s)
	} else if s, ok := tbl.GetInt("slotId"); ok {
		slot = int(s)
	} else if parsed, err := strconv.Atoi(rawKey); err == nil {
		slot = parsed
	}

	rawSlotKey, _ := tbl.GetString("slotKey")
	rawSlotName, _ := tbl.GetString("slotName")
	slotKey, slotName := ResolveEquipSlot(slot, rawSlotKey, rawSlotName)

	name, _ := tbl.GetString("name")
	name = esoparse.CleanCharacterName(name)
	link, _ := tbl.GetString("link")
	itemID, _ := tbl.GetInt("itemId")
	quality, _ := tbl.GetInt("quality")
	trait, _ := tbl.GetString("trait")
	trait = esoparse.CleanCharacterName(trait)
	setName, _ := tbl.GetString("setName")
	setName = esoparse.CleanCharacterName(setName)
	level, _ := tbl.GetInt("level")
	cp, _ := tbl.GetInt("cp")
	enchant, _ := tbl.GetString("enchant")
	enchant = esoparse.CleanCharacterName(enchant)
	condition, _ := tbl.GetInt("condition")
	icon, _ := tbl.GetString("icon")

	armorTypeInt, _ := tbl.GetInt("armorType")
	rawWeight, _ := tbl.GetString("weight")
	if rawWeight == "" {
		rawWeight, _ = tbl.GetString("armorWeight")
	}
	itemTypeInt, _ := tbl.GetInt("itemType")
	rawItemType, _ := tbl.GetString("itemType")
	weaponTypeInt, _ := tbl.GetInt("weaponType")
	rawSubType, _ := tbl.GetString("subType")
	if rawSubType == "" {
		rawSubType, _ = tbl.GetString("weaponTypeName")
	}
	weight, itemType, subType := ResolveGearTypeAndWeight(
		slotKey,
		int(armorTypeInt),
		rawWeight,
		int(itemTypeInt),
		rawItemType,
		int(weaponTypeInt),
		rawSubType,
		name,
		icon,
	)

	return EquippedItem{
		Slot:        slot,
		SlotKey:     slotKey,
		SlotName:    slotName,
		Name:        name,
		Link:        link,
		ItemID:      int(itemID),
		Quality:     int(quality),
		QualityName: ResolveQualityName(int(quality)),
		Trait:       trait,
		SetName:     setName,
		Weight:      weight,
		ItemType:    itemType,
		SubType:     subType,
		Level:       int(level),
		CP:          int(cp),
		Enchant:     enchant,
		Condition:   int(condition),
		Icon:        icon,
		IconURL:     ResolveIconURL(icon),
	}
}

func collectCompanionCollectiblesFromAccount(
	acctTbl *esoparse.LuaTable,
	accountName string,
	out map[string]map[int]bool,
) {
	if acctTbl == nil {
		return
	}
	colTbl := acctTbl.GetTable("collectibles")
	if colTbl == nil {
		return
	}
	accLower := strings.ToLower(strings.TrimSpace(accountName))
	if out[accLower] == nil {
		out[accLower] = make(map[int]bool)
	}
	for _, e := range colTbl.Entries {
		if e.Value.Kind != esoparse.LuaTableKind {
			continue
		}
		ct := e.Value.Table()
		unlockedVal := ct.Get("unlocked")
		if unlockedVal.Kind == esoparse.LuaBool && !unlockedVal.BoolVal {
			continue
		}
		colID, ok := ct.GetInt("id")
		if !ok || colID <= 0 {
			if parsed, err := strconv.Atoi(e.Key.String()); err == nil {
				colID = int64(parsed)
			}
		}
		cat, _ := ct.GetString("category")
		if IsCompanionCollectible(int(colID), cat) && colID > 0 {
			out[accLower][int(colID)] = true
		}
	}
}

func parseCharacterCompanions(compTbl *esoparse.LuaTable, fallbackActiveEquip []EquippedItem) CharacterCompanions {
	cc := CharacterCompanions{
		Scanned:         true,
		ActiveEquipment: fallbackActiveEquip,
	}

	if activeID, ok := compTbl.GetInt("activeId"); ok && activeID > 0 {
		cc.ActiveID = int(activeID)
	} else if activeDefID, ok := compTbl.GetInt("activeDefId"); ok && activeDefID > 0 {
		cc.ActiveID = int(activeDefID)
	}
	if activeName, ok := compTbl.GetString("activeName"); ok && activeName != "" {
		cc.ActiveName = esoparse.CleanCharacterName(activeName)
	}
	if activeSlug, ok := compTbl.GetString("activeSlug"); ok && activeSlug != "" {
		cc.ActiveSlug = strings.TrimSpace(activeSlug)
	}

	if eqTbl := compTbl.GetTable("equipment"); eqTbl != nil {
		cc.ActiveEquipment = parseEquipmentTable(eqTbl)
	} else if eqTbl := compTbl.GetTable("activeEquipment"); eqTbl != nil {
		cc.ActiveEquipment = parseEquipmentTable(eqTbl)
	}

	var parsedRoster []CompanionStatus
	if activeTbl := compTbl.GetTable("active"); activeTbl != nil {
		entry := parseCompanionEntry("", activeTbl)
		entry.IsActive = true
		entry.Unlocked = true
		if entry.DefID > 0 && cc.ActiveID == 0 {
			cc.ActiveID = entry.DefID
		}
		if entry.Name != "" && cc.ActiveName == "" {
			cc.ActiveName = entry.Name
		}
		if len(entry.Equipment) == 0 && len(cc.ActiveEquipment) > 0 {
			entry.Equipment = cc.ActiveEquipment
		} else if len(entry.Equipment) > 0 && len(cc.ActiveEquipment) == 0 {
			cc.ActiveEquipment = entry.Equipment
		}
		if entry.Name != "" || entry.DefID > 0 || entry.CollectibleID > 0 {
			parsedRoster = append(parsedRoster, entry)
		}
	}

	for _, rosterKey := range []string{"roster", "companions", "unlocked", "list"} {
		rosterTbl := compTbl.GetTable(rosterKey)
		if rosterTbl == nil {
			continue
		}
		for _, e := range rosterTbl.Entries {
			switch e.Value.Kind {
			case esoparse.LuaTableKind:
				entry := parseCompanionEntry(e.Key.String(), e.Value.Table())
				if rosterKey == "unlocked" && e.Value.Table().Get("unlocked").IsNil() {
					entry.Unlocked = true
				}
				if entry.Name != "" || entry.DefID > 0 || entry.CollectibleID > 0 {
					parsedRoster = append(parsedRoster, entry)
				}
			case esoparse.LuaBool:
				if e.Value.BoolVal {
					defID, _ := strconv.Atoi(e.Key.String())
					rawName := ""
					if defID == 0 {
						rawName = e.Key.String()
					}
					if resolved, ok := ResolveCompanion(defID, 0, rawName); ok {
						resolved.Unlocked = true
						parsedRoster = append(parsedRoster, resolved)
					}
				}
			}
		}
	}

	cc.Roster = parsedRoster
	return cc
}

func parseCompanionEntry(rawKey string, tbl *esoparse.LuaTable) CompanionStatus {
	defID := 0
	for _, k := range []string{"defId", "id", "companionId"} {
		if v, ok := tbl.GetInt(k); ok && v > 0 {
			defID = int(v)
			break
		}
	}
	if defID == 0 {
		if parsed, err := strconv.Atoi(rawKey); err == nil && parsed > 0 {
			defID = parsed
		}
	}
	colID := 0
	if v, ok := tbl.GetInt("collectibleId"); ok && v > 0 {
		colID = int(v)
	}
	rawName, _ := tbl.GetString("name")
	rawName = esoparse.CleanCharacterName(rawName)
	if rawName == "" && defID == 0 {
		rawName = esoparse.CleanCharacterName(rawKey)
	}

	entry, matched := ResolveCompanion(defID, colID, rawName)
	if !matched && rawName != "" {
		entry.Name = rawName
		entry.Slug = slugify(rawName)
	}
	if defID > 0 && entry.DefID == 0 {
		entry.DefID = defID
	}
	if colID > 0 && entry.CollectibleID == 0 {
		entry.CollectibleID = colID
	}
	if title, ok := tbl.GetString("title"); ok && title != "" {
		entry.Title = esoparse.CleanCharacterName(title)
	}
	if cls, ok := tbl.GetString("class"); ok && cls != "" {
		entry.Class = esoparse.CleanCharacterName(cls)
	}
	if chapter, ok := tbl.GetString("chapter"); ok && chapter != "" {
		entry.Chapter = esoparse.CleanCharacterName(chapter)
	}
	if icon, ok := tbl.GetString("icon"); ok && icon != "" {
		entry.Icon = icon
		entry.IconURL = ResolveIconURL(icon)
	}
	if lvl, ok := tbl.GetInt("level"); ok && lvl > 0 {
		entry.Level = int(lvl)
	}
	if rap, ok := tbl.GetInt("rapport"); ok {
		entry.Rapport = int(rap)
	}
	if unlockedVal := tbl.Get("unlocked"); unlockedVal.Kind == esoparse.LuaBool {
		entry.Unlocked = unlockedVal.BoolVal
	}
	if activeVal := tbl.Get("isActive"); activeVal.Kind == esoparse.LuaBool && activeVal.BoolVal {
		entry.IsActive = true
		entry.Unlocked = true
	} else if activeVal := tbl.Get("active"); activeVal.Kind == esoparse.LuaBool && activeVal.BoolVal {
		entry.IsActive = true
		entry.Unlocked = true
	}
	if eqTbl := tbl.GetTable("equipment"); eqTbl != nil {
		entry.Equipment = parseEquipmentTable(eqTbl)
	}
	return entry
}

type cachedCompanionEntry struct {
	status    CompanionStatus
	scannedAt int64
}

func mergeCompanionCacheEntry(
	cache map[string]map[string]cachedCompanionEntry,
	accountName string,
	entry CompanionStatus,
	scannedAt int64,
) {
	if cache == nil || (len(entry.Equipment) == 0 && entry.Level == 0) {
		return
	}
	slug := entry.Slug
	if slug == "" {
		if resolved, ok := ResolveCompanion(entry.DefID, entry.CollectibleID, entry.Name); ok {
			slug = resolved.Slug
		} else if entry.Name != "" {
			slug = slugify(entry.Name)
		}
	}
	if slug == "" {
		return
	}
	accLower := strings.ToLower(strings.TrimSpace(accountName))
	if cache[accLower] == nil {
		cache[accLower] = make(map[string]cachedCompanionEntry)
	}
	cur, exists := cache[accLower][slug]
	if !exists {
		if len(entry.Equipment) > 0 {
			eqCopy := make([]EquippedItem, len(entry.Equipment))
			copy(eqCopy, entry.Equipment)
			entry.Equipment = eqCopy
		}
		entry.Slug = slug
		cache[accLower][slug] = cachedCompanionEntry{
			status:    entry,
			scannedAt: scannedAt,
		}
		return
	}
	if entry.Level > cur.status.Level {
		cur.status.Level = entry.Level
	}
	if len(entry.Equipment) > 0 {
		replaceEquip := len(cur.status.Equipment) == 0 ||
			scannedAt > cur.scannedAt ||
			(scannedAt == cur.scannedAt && len(entry.Equipment) > len(cur.status.Equipment))
		if replaceEquip {
			eqCopy := make([]EquippedItem, len(entry.Equipment))
			copy(eqCopy, entry.Equipment)
			cur.status.Equipment = eqCopy
		}
	}
	if scannedAt > cur.scannedAt {
		cur.scannedAt = scannedAt
	}
	cache[accLower][slug] = cur
}

func finalizeCharacterCompanions(
	c *Character,
	acctCollectibles map[int]bool,
	acctCompCache map[string]cachedCompanionEntry,
) {
	if c == nil {
		return
	}

	// Fallback: if appearance.active.companion is present and companions.active wasn't set
	if col, ok := c.Appearance.Active["companion"]; ok && col.Name != "" {
		if c.Companions.ActiveName == "" && c.Companions.ActiveID == 0 {
			if resolved, matched := ResolveCompanion(0, col.ID, col.Name); matched {
				c.Companions.ActiveID = resolved.DefID
				c.Companions.ActiveSlug = resolved.Slug
				c.Companions.ActiveName = resolved.Name
			} else {
				c.Companions.ActiveName = col.Name
				c.Companions.ActiveSlug = slugify(col.Name)
			}
		}
	}

	roster := CanonicalCompanionRoster()
	bySlug := make(map[string]int, len(roster))
	for i := range roster {
		bySlug[roster[i].Slug] = i
		if acctCollectibles != nil && acctCollectibles[roster[i].CollectibleID] {
			roster[i].AccountUnlocked = true
		}
	}

	mergeEntry := func(dst *CompanionStatus, src CompanionStatus) {
		if src.Unlocked {
			dst.Unlocked = true
		}
		if src.IsActive {
			dst.IsActive = true
			dst.Unlocked = true
		}
		if src.Level > 0 {
			dst.Level = src.Level
		}
		if src.Rapport != 0 {
			dst.Rapport = src.Rapport
		}
		if src.Title != "" && dst.Title == "" {
			dst.Title = src.Title
		}
		if src.Class != "" && dst.Class == "" {
			dst.Class = src.Class
		}
		if src.Chapter != "" && dst.Chapter == "" {
			dst.Chapter = src.Chapter
		}
		if src.Icon != "" {
			dst.Icon = src.Icon
			dst.IconURL = src.IconURL
		}
		if len(src.Equipment) > 0 {
			dst.Equipment = src.Equipment
		}
	}

	for _, parsed := range c.Companions.Roster {
		idx := -1
		if parsed.Slug != "" {
			if i, ok := bySlug[parsed.Slug]; ok {
				idx = i
			}
		}
		if idx < 0 {
			for i := range roster {
				if (parsed.DefID > 0 && roster[i].DefID == parsed.DefID) ||
					(parsed.CollectibleID > 0 && roster[i].CollectibleID == parsed.CollectibleID) ||
					(parsed.Name != "" && strings.EqualFold(roster[i].Name, parsed.Name)) {
					idx = i
					break
				}
			}
		}
		if idx >= 0 {
			mergeEntry(&roster[idx], parsed)
		} else if parsed.Name != "" {
			if parsed.Slug == "" {
				parsed.Slug = slugify(parsed.Name)
			}
			bySlug[parsed.Slug] = len(roster)
			roster = append(roster, parsed)
		}
	}

	// Mark active companion across roster and link ActiveEquipment
	activeIdx := -1
	for i := range roster {
		if roster[i].IsActive ||
			(c.Companions.ActiveID > 0 && (roster[i].DefID == c.Companions.ActiveID || roster[i].CollectibleID == c.Companions.ActiveID)) ||
			(c.Companions.ActiveSlug != "" && roster[i].Slug == c.Companions.ActiveSlug) ||
			(c.Companions.ActiveName != "" && strings.EqualFold(roster[i].Name, c.Companions.ActiveName)) {
			activeIdx = i
			break
		}
	}

	// Handle active companion not yet in canonical catalog
	if activeIdx < 0 && c.Companions.ActiveName != "" {
		resolved, _ := ResolveCompanion(c.Companions.ActiveID, 0, c.Companions.ActiveName)
		resolved.IsActive = true
		resolved.Unlocked = true
		roster = append(roster, resolved)
		activeIdx = len(roster) - 1
	}

	if activeIdx >= 0 {
		roster[activeIdx].IsActive = true
		roster[activeIdx].Unlocked = true
		if c.Companions.ActiveID == 0 {
			c.Companions.ActiveID = roster[activeIdx].DefID
		}
		c.Companions.ActiveSlug = roster[activeIdx].Slug
		c.Companions.ActiveName = roster[activeIdx].Name
		if len(c.Companions.ActiveEquipment) > 0 && len(roster[activeIdx].Equipment) == 0 {
			roster[activeIdx].Equipment = make([]EquippedItem, len(c.Companions.ActiveEquipment))
			copy(roster[activeIdx].Equipment, c.Companions.ActiveEquipment)
		} else if len(roster[activeIdx].Equipment) > 0 && len(c.Companions.ActiveEquipment) == 0 {
			c.Companions.ActiveEquipment = make([]EquippedItem, len(roster[activeIdx].Equipment))
			copy(c.Companions.ActiveEquipment, roster[activeIdx].Equipment)
		}
	}

	// Hydrate account-wide companion gear & level ONLY for companions unlocked on this character.
	var charScannedAt int64
	if !c.ScannedAt.IsZero() {
		charScannedAt = c.ScannedAt.Unix()
	}
	for i := range roster {
		if roster[i].Unlocked {
			roster[i].AccountUnlocked = true
		}
		if !roster[i].Unlocked {
			// Companions not owned on this character must never inherit another character's gear, level, or rapport.
			roster[i].Level = 0
			roster[i].Rapport = 0
			roster[i].Equipment = nil
			continue
		}
		if cached, ok := acctCompCache[roster[i].Slug]; ok {
			if len(cached.status.Equipment) > 0 && (len(roster[i].Equipment) == 0 || cached.scannedAt > charScannedAt) {
				roster[i].Equipment = make([]EquippedItem, len(cached.status.Equipment))
				copy(roster[i].Equipment, cached.status.Equipment)
			}
			if cached.status.Level > roster[i].Level {
				roster[i].Level = cached.status.Level
			}
		}
	}
	if activeIdx >= 0 && len(roster[activeIdx].Equipment) > 0 {
		c.Companions.ActiveEquipment = make([]EquippedItem, len(roster[activeIdx].Equipment))
		copy(c.Companions.ActiveEquipment, roster[activeIdx].Equipment)
	}

	unlockedCount := 0
	for i := range roster {
		if roster[i].Unlocked {
			unlockedCount++
		}
	}

	c.Companions.Roster = roster
	c.Companions.UnlockedCount = unlockedCount
	c.Companions.TotalCount = len(roster)
}

func parseCollectibleEntry(category string, tbl *esoparse.LuaTable) *CollectibleEntry {
	if tbl == nil {
		return nil
	}
	id, _ := tbl.GetInt("id")
	name, _ := tbl.GetString("name")
	name = esoparse.CleanCharacterName(name)
	icon, _ := tbl.GetString("icon")
	if id <= 0 && name == "" {
		return nil
	}
	return &CollectibleEntry{
		Category: category,
		ID:       int(id),
		Name:     name,
		Icon:     icon,
		IconURL:  ResolveIconURL(icon),
	}
}

func extractActiveCollectible(
	charTbl *esoparse.LuaTable,
	app *Appearance,
	category string,
	topLevelKeys []string,
	appearanceKeysLower []string,
) *CollectibleEntry {
	var promoted *CollectibleEntry
	if charTbl != nil {
		for _, k := range topLevelKeys {
			if entryTbl := charTbl.GetTable(k); entryTbl != nil {
				if parsed := parseCollectibleEntry(category, entryTbl); parsed != nil {
					promoted = parsed
					break
				}
			}
		}
	}

	if app != nil && len(app.Active) > 0 {
		matchSet := make(map[string]bool, len(appearanceKeysLower))
		for _, ak := range appearanceKeysLower {
			matchSet[ak] = true
		}
		var keysToDelete []string
		for k := range app.Active {
			if matchSet[strings.ToLower(strings.TrimSpace(k))] {
				keysToDelete = append(keysToDelete, k)
			}
		}
		sort.Strings(keysToDelete)
		for _, k := range keysToDelete {
			entry := app.Active[k]
			if promoted == nil && (entry.ID > 0 || entry.Name != "") {
				copyEntry := entry
				copyEntry.Category = category
				if copyEntry.IconURL == "" && copyEntry.Icon != "" {
					copyEntry.IconURL = ResolveIconURL(copyEntry.Icon)
				}
				promoted = &copyEntry
			}
			delete(app.Active, k)
		}
		if len(app.Active) == 0 {
			app.Active = nil
		}
	}

	return promoted
}

func parseAppearance(appTbl *esoparse.LuaTable) Appearance {
	var app Appearance
	if outfitTbl := appTbl.GetTable("outfit"); outfitTbl != nil {
		idx, _ := outfitTbl.GetInt("index")
		name, _ := outfitTbl.GetString("name")
		if idx > 0 || name != "" {
			app.Outfit = &OutfitInfo{
				Index: int(idx),
				Name:  esoparse.CleanCharacterName(name),
			}
		}
	}
	if activeTbl := appTbl.GetTable("active"); activeTbl != nil {
		app.Active = make(map[string]CollectibleEntry, len(activeTbl.Entries))
		for _, e := range activeTbl.Entries {
			if e.Value.Kind != esoparse.LuaTableKind {
				continue
			}
			cat := e.Key.String()
			parsed := parseCollectibleEntry(cat, e.Value.Table())
			if parsed == nil || parsed.Name == "" {
				continue
			}
			app.Active[cat] = *parsed
		}
	}
	return app
}

func parseCaptureMarker(tbl *esoparse.LuaTable) *CaptureMarker {
	charID, _ := tbl.GetString("charId")
	charName, _ := tbl.GetString("charName")
	accountName, _ := tbl.GetString("accountName")
	requestedAt, _ := tbl.GetInt("requestedAt")
	mode, _ := tbl.GetString("mode")
	seq, _ := tbl.GetInt("seq")
	if charID == "" && charName == "" && requestedAt == 0 && seq == 0 {
		return nil
	}
	return &CaptureMarker{
		CharID:      charID,
		CharName:    esoparse.CleanCharacterName(charName),
		AccountName: accountName,
		RequestedAt: requestedAt,
		Mode:        mode,
		Seq:         seq,
	}
}
