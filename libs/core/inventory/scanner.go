package inventory

import (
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
	itemLinkRegex = regexp.MustCompile(`\|H[^:]*:item:[^\[]*\[([^\]]+)\]\|h`)
	cleanCharsRegex = regexp.MustCompile(`[^a-z0-9]+`)
)

// NormalizeName cleans ESO formatting and strips non-alphanumeric characters for fuzzy matching.
func NormalizeName(s string) string {
	cleaned := esoparse.CleanCharacterName(s)
	cleaned = strings.ToLower(cleaned)
	cleaned = cleanCharsRegex.ReplaceAllString(cleaned, " ")
	return strings.TrimSpace(cleaned)
}

// OwnershipScanner inspects local ESO SavedVariables and manual overrides
// to detect if a player owns, has learned, or has collected vendor items.
type OwnershipScanner struct {
	mu           sync.RWMutex
	svPath       string
	manualOwned  map[string]bool
	scannedFiles bool
	detected     map[string]esovendors.OwnershipStatus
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
		svPath:      svPath,
		manualOwned: manualMap,
		detected:    make(map[string]esovendors.OwnershipStatus),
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

	// 1. Check manual overrides first
	if (normItem != "" && s.manualOwned[normItem]) || (normSet != "" && s.manualOwned[normSet]) {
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

	// 3. Check exact normalized item match
	if normItem != "" {
		if st, ok := s.detected[normItem]; ok {
			return st
		}
	}

	// 4. Check set match
	if normSet != "" {
		if st, ok := s.detected[normSet]; ok {
			return st
		}
	}

	// 5. Partial / substring matching for item names (e.g. "Ring of the Sun (Healthy)" vs "Ring of the Sun")
	for key, st := range s.detected {
		if normItem != "" && (strings.Contains(normItem, key) || strings.Contains(key, normItem)) {
			return st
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
