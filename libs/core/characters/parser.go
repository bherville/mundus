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
	return out
}

func parseSavedVarsTables(tables map[string]*esoparse.LuaTable) ParsedSavedVars {
	res := ParsedSavedVars{
		AddonCaptureMode: "unknown",
	}

	byIdentity := make(map[string]*Character)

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
		parseInventoryModuleFallback(invData, byIdentity)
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
		parseCharactersModuleData(charData, byIdentity)
	}

	res.Characters = make([]Character, 0, len(byIdentity))
	for _, c := range byIdentity {
		if len(c.Equipment) > 1 {
			sort.Slice(c.Equipment, func(i, j int) bool {
				return c.Equipment[i].Slot < c.Equipment[j].Slot
			})
		}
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

func parseInventoryModuleFallback(invData *esoparse.LuaTable, byIdentity map[string]*Character) {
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

func parseCharactersModuleData(charData *esoparse.LuaTable, byIdentity map[string]*Character) {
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
				c.Equipment = make([]EquippedItem, 0, len(eqTbl.Entries))
				for _, e := range eqTbl.Entries {
					if e.Value.Kind != esoparse.LuaTableKind {
						continue
					}
					item := parseEquipmentEntry(e.Key.String(), e.Value.Table())
					if item.Name != "" {
						c.Equipment = append(c.Equipment, item)
					}
				}
			}

			// Appearance
			if appTbl := ct.GetTable("appearance"); appTbl != nil {
				c.Appearance = parseAppearance(appTbl)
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
	setName, _ := tbl.GetString("setName")
	setName = esoparse.CleanCharacterName(setName)
	level, _ := tbl.GetInt("level")
	cp, _ := tbl.GetInt("cp")
	enchant, _ := tbl.GetString("enchant")
	condition, _ := tbl.GetInt("condition")
	icon, _ := tbl.GetString("icon")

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
		Level:       int(level),
		CP:          int(cp),
		Enchant:     enchant,
		Condition:   int(condition),
		Icon:        icon,
		IconURL:     ResolveIconURL(icon),
	}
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
			ct := e.Value.Table()
			cat := e.Key.String()
			name, _ := ct.GetString("name")
			name = esoparse.CleanCharacterName(name)
			if name == "" {
				continue
			}
			id, _ := ct.GetInt("id")
			icon, _ := ct.GetString("icon")
			app.Active[cat] = CollectibleEntry{
				Category: cat,
				ID:       int(id),
				Name:     name,
				Icon:     icon,
				IconURL:  ResolveIconURL(icon),
			}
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
