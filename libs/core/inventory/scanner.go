package inventory

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"

	"gitlab.com/bherville/mundus/libs/core/esoparse"
	"gitlab.com/bherville/mundus/libs/esovendors"
)

var (
	// itemLinkRegex matches ESO item links: |H<tag>:item:<id>:<...>[<Item Name>]|h
	itemLinkRegex   = regexp.MustCompile(`\|H[^:]*:item:[^\[]*\[([^\]]+)\]\|h`)
	cleanCharsRegex = regexp.MustCompile(`[^a-z0-9]+`)
)

// canonicalGrimoireAchievementIDs maps ESO Scribing Grimoire achievement IDs to their canonical normalized Grimoire names.
var canonicalGrimoireAchievementIDs = map[string]string{
	"4087": "vault",
	"4088": "traveling knife",
	"4089": "shield throw",
	"4090": "smash",
	"4091": "elemental explosion",
	"4092": "mender s bond",
	"4093": "ulfsild s contingency",
	"4094": "torchbearer",
	"4095": "soul burst",
	"4096": "trample",
	"4097": "banner bearer",
	"4230": "banner bearer",
}

// canonicalGrimoireNames lists known normalized Grimoire display names for achievement name matching.
var canonicalGrimoireNames = map[string]bool{
	"vault":                 true,
	"traveling knife":       true,
	"shield throw":          true,
	"smash":                 true,
	"elemental explosion":   true,
	"mender s bond":         true,
	"ulfsild s contingency": true,
	"torchbearer":           true,
	"soul burst":            true,
	"trample":               true,
	"banner bearer":         true,
	"soul touch":            true,
}

// NormalizeName cleans ESO formatting and strips non-alphanumeric characters for fuzzy matching.
func NormalizeName(s string) string {
	cleaned := esoparse.CleanCharacterName(s)
	cleaned = strings.ToLower(cleaned)
	cleaned = cleanCharsRegex.ReplaceAllString(cleaned, " ")
	return strings.TrimSpace(cleaned)
}

// stripVendorItemPrefix removes common ESO vendor/tooltip prefixes from a normalized item name
// and returns the stripped name along with a semantic item kind ("grimoire", "focus_script",
// "signature_script", "affix_script", "script", "collectible", or "").
func stripVendorItemPrefix(normItem string) (string, string) {
	prefixes := []struct {
		prefix string
		kind   string
	}{
		{"grimoire ", "grimoire"},
		{"bound focus script ", "focus_script"},
		{"focus script ", "focus_script"},
		{"bound signature script ", "signature_script"},
		{"signature script ", "signature_script"},
		{"bound affix script ", "affix_script"},
		{"affix script ", "affix_script"},
		{"bound script ", "script"},
		{"script ", "script"},
		{"bound style page ", "collectible"},
		{"style page ", "collectible"},
		{"runebox ", "collectible"},
		{"lead ", "collectible"},
	}

	for _, p := range prefixes {
		if strings.HasPrefix(normItem, p.prefix) {
			stripped := strings.TrimSpace(strings.TrimPrefix(normItem, p.prefix))
			if stripped != "" {
				return stripped, p.kind
			}
		}
	}
	return "", ""
}

func isScribingKind(kind string) bool {
	switch kind {
	case "grimoire", "focus_script", "signature_script", "affix_script", "script":
		return true
	default:
		return false
	}
}

// containsWholeWords checks whether needle appears in haystack on whole-word boundaries.
func containsWholeWords(haystack, needle string) bool {
	if haystack == "" || needle == "" {
		return false
	}
	if haystack == needle {
		return true
	}
	paddedHay := " " + haystack + " "
	paddedNeedle := " " + needle + " "
	return strings.Contains(paddedHay, paddedNeedle)
}

// OwnershipScanner inspects local ESO SavedVariables and manual overrides
// to detect if a player owns, has learned, or has collected vendor items.
type OwnershipScanner struct {
	mu                     sync.RWMutex
	svPath                 string
	manualOwned            map[string]bool
	scannedFiles           bool
	detected               map[string]esovendors.OwnershipStatus
	detectedScribing       map[string]esovendors.OwnershipStatus
	detectedCollectibles   map[string]esovendors.OwnershipStatus
	detectedAchievements   map[string]esovendors.OwnershipStatus
	focusScriptMastery     bool
	signatureScriptMastery bool
	affixScriptMastery     bool
}

// NewOwnershipScanner creates an ownership scanner with the given SavedVariables path and manual item list.
func NewOwnershipScanner(svPath string, manualOwned []string) *OwnershipScanner {
	manualMap := make(map[string]bool)
	for _, item := range manualOwned {
		norm := NormalizeName(item)
		if norm != "" {
			manualMap[norm] = true
		}
	}

	return &OwnershipScanner{
		svPath:               svPath,
		manualOwned:          manualMap,
		detected:             make(map[string]esovendors.OwnershipStatus),
		detectedScribing:     make(map[string]esovendors.OwnershipStatus),
		detectedCollectibles: make(map[string]esovendors.OwnershipStatus),
		detectedAchievements: make(map[string]esovendors.OwnershipStatus),
	}
}

// SetManualOwned updates the list of manually marked items.
func (s *OwnershipScanner) SetManualOwned(manualOwned []string) {
	s.mu.Lock()
	defer s.mu.Unlock()

	s.manualOwned = make(map[string]bool)
	for _, item := range manualOwned {
		norm := NormalizeName(item)
		if norm != "" {
			s.manualOwned[norm] = true
		}
	}
}

// CheckOwnership returns whether the specified item or set is owned.
func (s *OwnershipScanner) CheckOwnership(itemName, setName string) esovendors.OwnershipStatus {
	s.mu.Lock()
	defer s.mu.Unlock()

	normItem := NormalizeName(itemName)
	normSet := NormalizeName(setName)
	strippedItem, itemKind := stripVendorItemPrefix(normItem)

	// 1. Check manual overrides first
	if (normItem != "" && s.manualOwned[normItem]) ||
		(strippedItem != "" && s.manualOwned[strippedItem]) ||
		(normSet != "" && s.manualOwned[normSet]) {
		return esovendors.OwnershipStatus{
			Status: "owned",
			Source: "Manual",
			Detail: "Manually marked as owned",
		}
	}

	// 2. Scan SavedVariables if not yet loaded
	if !s.scannedFiles {
		s.scanSavedVariablesLocked()
		s.scannedFiles = true
	}

	// 3. Check exact Scribing unlock match (takes precedence over duplicate copies in bags)
	if isScribingKind(itemKind) {
		if normItem != "" {
			if st, ok := s.detectedScribing[normItem]; ok {
				return st
			}
		}
		if strippedItem != "" {
			if st, ok := s.detectedScribing[strippedItem]; ok {
				return st
			}
		}
	}

	// 4. Check exact normalized item match (bags, banks, Character Knowledge, collectibles, etc.)
	if normItem != "" {
		if st, ok := s.detected[normItem]; ok {
			return st
		}
		if st, ok := s.detectedCollectibles[normItem]; ok {
			return st
		}
		if st, ok := s.detectedAchievements[normItem]; ok {
			return st
		}
	}

	// 5. Check prefix-stripped match in Scribing/Collectibles (e.g. "Grimoire: Vault" -> "vault",
	// "Bound Affix Script: Expedition" -> "expedition", "Runebox: X" -> "x")
	if strippedItem != "" {
		if isScribingKind(itemKind) {
			if st, ok := s.detectedScribing[strippedItem]; ok {
				return st
			}
			// Fallback to Character Knowledge / generic detected if it matches a known script/grimoire entry
			if st, ok := s.detected[strippedItem]; ok && st.Status == "learned" {
				return st
			}
			if itemKind != "grimoire" {
				if st, ok := s.detected["script "+strippedItem]; ok && st.Status == "learned" {
					return st
				}
			}
		} else if itemKind == "collectible" {
			if st, ok := s.detectedCollectibles[strippedItem]; ok {
				return st
			}
		}
	}

	// 6. Check ESO Script Category Mastery achievements (3996, 3997, 3998)
	switch itemKind {
	case "focus_script":
		if s.focusScriptMastery {
			return esovendors.OwnershipStatus{
				Status: "learned",
				Source: "Mundus Advisor",
				Detail: "Scribing Script (Focus Script Mastery)",
			}
		}
	case "signature_script":
		if s.signatureScriptMastery {
			return esovendors.OwnershipStatus{
				Status: "learned",
				Source: "Mundus Advisor",
				Detail: "Scribing Script (Signature Script Mastery)",
			}
		}
	case "affix_script":
		if s.affixScriptMastery {
			return esovendors.OwnershipStatus{
				Status: "learned",
				Source: "Mundus Advisor",
				Detail: "Scribing Script (Affix Script Mastery)",
			}
		}
	}

	// 7. Check exact set match
	if normSet != "" {
		if st, ok := s.detected[normSet]; ok {
			return st
		}
	}

	// 8. Partial / variant matching for non-scribing, non-collectible item names
	// (e.g. "Ring of the Sun (Healthy)" vs "Ring of the Sun").
	// Requires whole-word boundaries, minimum key length (or multi-word phrase), and deterministic longest-key selection.
	if normItem != "" && !isScribingKind(itemKind) && itemKind != "collectible" {
		bestLen := 0
		var bestStatus esovendors.OwnershipStatus
		for key, st := range s.detected {
			if len(key) < 6 && !strings.Contains(key, " ") {
				continue
			}
			if containsWholeWords(normItem, key) || containsWholeWords(key, normItem) {
				if len(key) > bestLen || (len(key) == bestLen && st.Status < bestStatus.Status) {
					bestLen = len(key)
					bestStatus = st
				}
			}
		}
		if bestLen > 0 {
			return bestStatus
		}
	}

	return esovendors.OwnershipStatus{
		Status: "unowned",
	}
}

// scanSavedVariablesLocked reads known inventory/collection SavedVariables files.
func (s *OwnershipScanner) scanSavedVariablesLocked() {
	if s.svPath == "" {
		return
	}

	info, err := os.Stat(s.svPath)
	if err != nil || !info.IsDir() {
		return
	}

	// 1. Inventory Insight
	s.scanInventoryInsight()

	// 2. Character Knowledge
	s.scanCharacterKnowledge()

	// 3. Item Set Browser / LibSetCollector
	s.scanItemSetBrowser()

	// 4. Companion Module (!MundusCollector)
	s.scanMundusCollector()

	// 5. Mundus Advisor SavedVariables (MundusAdvisor.lua)
	s.scanMundusAdvisor()
}

// scanInventoryInsight parses InventoryInsight.lua for items stored in character bags/banks.
func (s *OwnershipScanner) scanInventoryInsight() {
	candidates := []string{
		filepath.Join(s.svPath, "InventoryInsight.lua"),
		filepath.Join(s.svPath, "IIData.lua"),
	}

	for _, path := range candidates {
		tables, err := esoparse.ParseSavedVariablesFile(path)
		if err != nil || len(tables) == 0 {
			continue
		}

		for _, root := range tables {
			s.extractItemsFromTable(root, "Inventory Insight", "in_inventory", "Stored in Inventory/Bank")
		}
	}
}

// scanCharacterKnowledge parses CharacterKnowledge.lua for known motifs/recipes/scripts.
func (s *OwnershipScanner) scanCharacterKnowledge() {
	path := filepath.Join(s.svPath, "CharacterKnowledge.lua")
	tables, err := esoparse.ParseSavedVariablesFile(path)
	if err != nil || len(tables) == 0 {
		return
	}

	for _, root := range tables {
		s.extractItemsFromTable(root, "Character Knowledge", "learned", "Learned Recipe/Script/Motif")
	}
}

// scanItemSetBrowser parses ItemSetBrowser.lua or LibSetCollector.lua for stickerbook unlocks.
func (s *OwnershipScanner) scanItemSetBrowser() {
	candidates := []string{
		filepath.Join(s.svPath, "ItemSetBrowser.lua"),
		filepath.Join(s.svPath, "LibSetCollector.lua"),
	}

	for _, path := range candidates {
		tables, err := esoparse.ParseSavedVariablesFile(path)
		if err != nil || len(tables) == 0 {
			continue
		}

		for _, root := range tables {
			s.extractItemsFromTable(root, "Item Set Browser", "collected", "Unlocked in Set Collections (Stickerbook)")
		}
	}
}

// scanMundusCollector parses native !MundusCollector.lua companion file if present.
func (s *OwnershipScanner) scanMundusCollector() {
	path := filepath.Join(s.svPath, "!MundusCollector.lua")
	tables, err := esoparse.ParseSavedVariablesFile(path)
	if err != nil || len(tables) == 0 {
		return
	}

	for _, root := range tables {
		s.extractItemsFromTable(root, "Mundus Companion", "collected", "Tracked by Mundus Companion")
	}
}

// scanMundusAdvisor parses MundusAdvisor.lua SavedVariables for scanned character bags,
// banks, collectibles, achievements, and scribing unlocks.
func (s *OwnershipScanner) scanMundusAdvisor() {
	path := filepath.Join(s.svPath, "MundusAdvisor.lua")
	tables, err := esoparse.ParseSavedVariablesFile(path)
	if err != nil || len(tables) == 0 {
		return
	}

	for _, root := range tables {
		s.walkMundusAdvisorTables(root)
	}
}

func (s *OwnershipScanner) walkMundusAdvisorTables(tbl *esoparse.LuaTable) {
	if tbl == nil {
		return
	}
	if modsTbl := tbl.GetTable("modules"); modsTbl != nil {
		if invTbl := modsTbl.GetTable("inventory"); invTbl != nil {
			if dataTbl := invTbl.GetTable("data"); dataTbl != nil {
				s.extractMundusAdvisorData(dataTbl)
			}
		}
		if charsModTbl := modsTbl.GetTable("characters"); charsModTbl != nil {
			if dataTbl := charsModTbl.GetTable("data"); dataTbl != nil {
				s.extractMundusAdvisorCharacterSnapshots(dataTbl)
			}
		}
		return
	}
	for _, entry := range tbl.Entries {
		if entry.Value.Kind == esoparse.LuaTableKind {
			s.walkMundusAdvisorTables(entry.Value.Table())
		}
	}
}

func (s *OwnershipScanner) extractMundusAdvisorCharacterSnapshots(dataTbl *esoparse.LuaTable) {
	accountsTbl := dataTbl.GetTable("accounts")
	if accountsTbl == nil {
		return
	}

	for _, accEntry := range accountsTbl.Entries {
		if accEntry.Value.Kind != esoparse.LuaTableKind {
			continue
		}
		accTbl := accEntry.Value.Table()
		charsTbl := accTbl.GetTable("characters")
		if charsTbl == nil {
			continue
		}
		for _, charEntry := range charsTbl.Entries {
			if charEntry.Value.Kind != esoparse.LuaTableKind {
				continue
			}
			charTbl := charEntry.Value.Table()
			charName, _ := charTbl.GetString("name")
			charName = esoparse.CleanCharacterName(charName)
			detail := "Equipped"
			if charName != "" {
				detail = "Equipped (" + charName + ")"
			}
			if eqTbl := charTbl.GetTable("equipment"); eqTbl != nil {
				for _, eqEntry := range eqTbl.Entries {
					if eqEntry.Value.Kind != esoparse.LuaTableKind {
						continue
					}
					itemTbl := eqEntry.Value.Table()
					link, _ := itemTbl.GetString("link")
					name, _ := itemTbl.GetString("name")
					setName, _ := itemTbl.GetString("setName")
					s.registerAdvisorBagItem(name, link, setName, "in_inventory", detail)
				}
			}
			if scribingTbl := charTbl.GetTable("scribing"); scribingTbl != nil {
				s.extractAdvisorScribingTable(scribingTbl)
			}
		}
	}
}

func (s *OwnershipScanner) extractMundusAdvisorData(dataTbl *esoparse.LuaTable) {
	accountsTbl := dataTbl.GetTable("accounts")
	if accountsTbl == nil {
		return
	}

	for _, accEntry := range accountsTbl.Entries {
		if accEntry.Value.Kind != esoparse.LuaTableKind {
			continue
		}
		accTbl := accEntry.Value.Table()

		if charsTbl := accTbl.GetTable("characters"); charsTbl != nil {
			for _, charEntry := range charsTbl.Entries {
				if charEntry.Value.Kind != esoparse.LuaTableKind {
					continue
				}
				charTbl := charEntry.Value.Table()
				charName, _ := charTbl.GetString("name")
				if charName == "" {
					charName = charEntry.Key.String()
				}
				charName = esoparse.CleanCharacterName(charName)
				detail := "Stored in Inventory"
				if charName != "" {
					detail = "Character: " + charName
				}
				if bagsTbl := charTbl.GetTable("bags"); bagsTbl != nil {
					for _, bagEntry := range bagsTbl.Entries {
						if bagEntry.Value.Kind == esoparse.LuaTableKind {
							s.extractAdvisorBagItems(bagEntry.Value.Table(), "in_inventory", detail)
						}
					}
				}
				if scribingTbl := charTbl.GetTable("scribing"); scribingTbl != nil {
					s.extractAdvisorScribingTable(scribingTbl)
				}
			}
		}

		if banksTbl := accTbl.GetTable("banks"); banksTbl != nil {
			for _, bankEntry := range banksTbl.Entries {
				if bankEntry.Value.Kind != esoparse.LuaTableKind {
					continue
				}
				locKey := bankEntry.Key.String()
				detail := advisorBankDetail(locKey)
				s.extractAdvisorBagItems(bankEntry.Value.Table(), "in_inventory", detail)
			}
		}

		if collTbl := accTbl.GetTable("collectibles"); collTbl != nil {
			s.extractAdvisorCollectibles(collTbl)
		}

		if achTbl := accTbl.GetTable("achievements"); achTbl != nil {
			s.extractAdvisorAchievements(achTbl)
		}

		if scribingTbl := accTbl.GetTable("scribing"); scribingTbl != nil {
			s.extractAdvisorScribingTable(scribingTbl)
		}
	}
}

func (s *OwnershipScanner) extractAdvisorScribingTable(scribingTbl *esoparse.LuaTable) {
	if scribingTbl == nil {
		return
	}

	if grimoires := scribingTbl.GetTable("grimoires"); grimoires != nil {
		for _, entry := range grimoires.Entries {
			if entry.Value.Kind != esoparse.LuaTableKind {
				continue
			}
			itemTbl := entry.Value.Table()
			charCount := advisorUnlockedCharCount(itemTbl)
			okVal, hasBool := itemTbl.GetBool("unlocked")
			if (!hasBool || !okVal) && charCount == 0 {
				continue
			}
			name, _ := itemTbl.GetString("name")
			detail := "Scribing Grimoire"
			if charCount > 0 {
				detail = formatAdvisorScribingDetail(detail, charCount)
			}
			s.registerAdvisorGrimoire(name, detail)
		}
	}

	if scripts := scribingTbl.GetTable("scripts"); scripts != nil {
		for _, entry := range scripts.Entries {
			if entry.Value.Kind != esoparse.LuaTableKind {
				continue
			}
			itemTbl := entry.Value.Table()
			charCount := advisorUnlockedCharCount(itemTbl)
			okVal, hasBool := itemTbl.GetBool("unlocked")
			if (!hasBool || !okVal) && charCount == 0 {
				continue
			}
			name, _ := itemTbl.GetString("name")
			kind, _ := itemTbl.GetString("kind")
			detail := "Scribing Script"
			if charCount > 0 {
				detail = formatAdvisorScribingDetail(detail, charCount)
			}
			s.registerAdvisorScript(name, kind, detail)
		}
	}
}

func advisorUnlockedCharCount(itemTbl *esoparse.LuaTable) int {
	for _, field := range []string{"characters", "unlockedBy", "knownBy"} {
		if tbl := itemTbl.GetTable(field); tbl != nil {
			count := 0
			for _, e := range tbl.Entries {
				if e.Value.Kind == esoparse.LuaBool && !e.Value.BoolVal {
					continue
				}
				count++
			}
			if count > 0 {
				return count
			}
		}
	}
	return 0
}

func formatAdvisorScribingDetail(base string, charCount int) string {
	if charCount == 1 {
		return fmt.Sprintf("%s (1 character)", base)
	}
	return fmt.Sprintf("%s (%d characters)", base, charCount)
}

func advisorBankDetail(locKey string) string {
	switch locKey {
	case "craftBag", "craft", "craft_iifa":
		return "Craft Bag"
	case "subscriber_bank", "subscriberBank":
		return "ESO Plus Bank"
	case "bank", "bank_iifa":
		return "Bank"
	default:
		if strings.HasPrefix(locKey, "houseBank") || strings.HasPrefix(locKey, "house_") {
			return "House Storage"
		}
		return "Bank"
	}
}

func (s *OwnershipScanner) extractAdvisorBagItems(locTbl *esoparse.LuaTable, status, detail string) {
	itemsTbl := locTbl.GetTable("items")
	if itemsTbl == nil {
		return
	}
	for _, entry := range itemsTbl.Entries {
		if entry.Value.Kind != esoparse.LuaTableKind {
			continue
		}
		itemTbl := entry.Value.Table()
		link, _ := itemTbl.GetString("link")
		name, _ := itemTbl.GetString("name")
		setName, _ := itemTbl.GetString("setName")
		s.registerAdvisorBagItem(name, link, setName, status, detail)
	}
}

func (s *OwnershipScanner) registerAdvisorBagItem(name, link, setName, status, detail string) {
	resolved := ""
	if link != "" {
		if matches := itemLinkRegex.FindStringSubmatch(link); len(matches) > 1 {
			resolved = matches[1]
		}
	}
	if resolved == "" {
		resolved = name
	}
	norm := NormalizeName(resolved)
	if norm != "" && len(norm) > 2 {
		s.detected[norm] = esovendors.OwnershipStatus{
			Status: status,
			Source: "Mundus Advisor",
			Detail: detail,
		}
	}
	if normSet := NormalizeName(setName); normSet != "" && len(normSet) > 2 {
		if _, exists := s.detected[normSet]; !exists {
			s.detected[normSet] = esovendors.OwnershipStatus{
				Status: status,
				Source: "Mundus Advisor",
				Detail: detail,
			}
		}
	}
}

func (s *OwnershipScanner) extractAdvisorCollectibles(tbl *esoparse.LuaTable) {
	for _, entry := range tbl.Entries {
		if entry.Value.Kind != esoparse.LuaTableKind {
			continue
		}
		itemTbl := entry.Value.Table()
		if okVal, hasBool := itemTbl.GetBool("unlocked"); !hasBool || !okVal {
			continue
		}
		name, _ := itemTbl.GetString("name")
		link, _ := itemTbl.GetString("link")
		resolved := resolveAdvisorEntryName(name, link)
		norm := NormalizeName(resolved)
		if norm == "" || len(norm) <= 2 {
			continue
		}
		st := esovendors.OwnershipStatus{
			Status: "collected",
			Source: "Mundus Advisor",
			Detail: "Collectibles",
		}
		s.detectedCollectibles[norm] = st
		s.detected[norm] = st
	}
}

func (s *OwnershipScanner) extractAdvisorAchievements(tbl *esoparse.LuaTable) {
	for _, entry := range tbl.Entries {
		if entry.Value.Kind != esoparse.LuaTableKind {
			continue
		}
		itemTbl := entry.Value.Table()
		if okVal, hasBool := itemTbl.GetBool("completed"); !hasBool || !okVal {
			continue
		}
		achID := strings.TrimSpace(entry.Key.String())
		if achID == "" {
			if numID, ok := itemTbl.GetInt("id"); ok && numID > 0 {
				achID = fmt.Sprintf("%d", numID)
			}
		}
		name, _ := itemTbl.GetString("name")
		norm := NormalizeName(name)

		// 1. Check ESO Scribing Script Mastery achievements (3996, 3997, 3998)
		switch {
		case achID == "3996" || norm == "focus script mastery":
			s.focusScriptMastery = true
			continue
		case achID == "3997" || norm == "signature script mastery":
			s.signatureScriptMastery = true
			continue
		case achID == "3998" || norm == "affix script mastery":
			s.affixScriptMastery = true
			continue
		}

		// 2. Check Class Mastery Script achievements (4353-4359)
		if isClassMasteryAchievement(achID, norm) {
			s.registerAdvisorScript("Class Mastery", "Signature Script", "Scribing Script")
			continue
		}

		// 3. Check Grimoire Unlock achievements (4087-4097, 4230, or canonical Grimoire name)
		if canonicalGrimoire, ok := canonicalGrimoireAchievementIDs[achID]; ok {
			s.registerAdvisorGrimoire(canonicalGrimoire, "Scribing Grimoire")
			continue
		}
		stripped, kind := stripVendorItemPrefix(norm)
		grimoireCandidate := norm
		if kind == "grimoire" && stripped != "" {
			grimoireCandidate = stripped
		}
		if canonicalGrimoireNames[grimoireCandidate] {
			s.registerAdvisorGrimoire(grimoireCandidate, "Scribing Grimoire")
			continue
		}

		// 4. Store remaining completed achievements for exact-only lookup (never partial/substring)
		if norm != "" && len(norm) > 2 {
			s.detectedAchievements[norm] = esovendors.OwnershipStatus{
				Status: "collected",
				Source: "Mundus Advisor",
				Detail: "Achievements",
			}
		}
	}
}

func isClassMasteryAchievement(achID, normName string) bool {
	switch achID {
	case "4353", "4354", "4355", "4356", "4357", "4358", "4359":
		return true
	}
	return normName == "class mastery" || strings.HasSuffix(normName, " class mastery")
}

func (s *OwnershipScanner) registerAdvisorGrimoire(name, detail string) {
	norm := NormalizeName(name)
	if stripped, kind := stripVendorItemPrefix(norm); kind == "grimoire" && stripped != "" {
		norm = stripped
	}
	if norm == "" || len(norm) <= 2 {
		return
	}
	st := esovendors.OwnershipStatus{
		Status: "learned",
		Source: "Mundus Advisor",
		Detail: detail,
	}
	s.detectedScribing[norm] = st
	s.detectedScribing["grimoire "+norm] = st
}

func (s *OwnershipScanner) registerAdvisorScript(name, kind, detail string) {
	norm := NormalizeName(name)
	if stripped, k := stripVendorItemPrefix(norm); isScribingKind(k) && stripped != "" {
		norm = stripped
	}
	if norm == "" || len(norm) <= 2 {
		return
	}
	st := esovendors.OwnershipStatus{
		Status: "learned",
		Source: "Mundus Advisor",
		Detail: detail,
	}
	s.detectedScribing[norm] = st
	s.detectedScribing["script "+norm] = st
	s.detectedScribing["bound script "+norm] = st

	normKind := NormalizeName(kind)
	switch normKind {
	case "focus script":
		s.detectedScribing["focus script "+norm] = st
		s.detectedScribing["bound focus script "+norm] = st
	case "signature script":
		s.detectedScribing["signature script "+norm] = st
		s.detectedScribing["bound signature script "+norm] = st
	case "affix script":
		s.detectedScribing["affix script "+norm] = st
		s.detectedScribing["bound affix script "+norm] = st
	default:
		for _, slotPrefix := range []string{
			"focus script ", "bound focus script ",
			"signature script ", "bound signature script ",
			"affix script ", "bound affix script ",
		} {
			s.detectedScribing[slotPrefix+norm] = st
		}
	}
}

func resolveAdvisorEntryName(name, link string) string {
	if link != "" {
		if matches := itemLinkRegex.FindStringSubmatch(link); len(matches) > 1 {
			return matches[1]
		}
	}
	return name
}

// extractItemsFromTable recursively extracts item names and set names from parsed Lua tables.
func (s *OwnershipScanner) extractItemsFromTable(tbl *esoparse.LuaTable, source, status, detail string) {
	if tbl == nil {
		return
	}

	for _, entry := range tbl.Entries {
		// Key matching
		keyStr := entry.Key.String()
		if keyStr != "" && !strings.HasPrefix(keyStr, "$") && !strings.HasPrefix(keyStr, "@") {
			// Check if key contains an item link: |H...[Item Name]|h
			if matches := itemLinkRegex.FindStringSubmatch(keyStr); len(matches) > 1 {
				norm := NormalizeName(matches[1])
				if norm != "" && len(norm) > 2 {
					s.detected[norm] = esovendors.OwnershipStatus{
						Status: status,
						Source: source,
						Detail: detail,
					}
				}
			} else {
				normKey := NormalizeName(keyStr)
				if normKey != "" && len(normKey) > 3 {
					// Only register if value indicates collected/true/unlocked
					if entry.Value.Kind == esoparse.LuaBool && entry.Value.BoolVal {
						s.detected[normKey] = esovendors.OwnershipStatus{
							Status: status,
							Source: source,
							Detail: detail,
						}
					}
				}
			}
		}

		// Value matching
		switch entry.Value.Kind {
		case esoparse.LuaTableKind:
			s.extractItemsFromTable(entry.Value.Table(), source, status, detail)
		case esoparse.LuaString:
			strVal := entry.Value.String()
			if matches := itemLinkRegex.FindStringSubmatch(strVal); len(matches) > 1 {
				norm := NormalizeName(matches[1])
				if norm != "" && len(norm) > 2 {
					s.detected[norm] = esovendors.OwnershipStatus{
						Status: status,
						Source: source,
						Detail: detail,
					}
				}
			}
		}
	}
}
