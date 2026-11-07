package esoparse

import (
	"os"
	"path/filepath"
	"strings"
)

// CharacterScopeInfo represents a player character associated with an ESO account.
type CharacterScopeInfo struct {
	Name        string
	AccountName string
}

// ParseZOIngame extracts player accounts and character names from ESO's native ZO_Ingame.lua.
func ParseZOIngame(filePath string) (map[string]map[string]CharacterScopeInfo, error) {
	tables, err := ParseSavedVariablesFile(filePath)
	if err != nil {
		return nil, err
	}

	result := make(map[string]map[string]CharacterScopeInfo)

	// In ESO, the root table is typically ZO_Ingame_SavedVariables
	var root *LuaTable
	if tbl, ok := tables["ZO_Ingame_SavedVariables"]; ok {
		root = tbl
	} else {
		for _, tbl := range tables {
			root = tbl
			break
		}
	}

	if root == nil {
		return result, nil
	}

	defaultTbl := root.GetTable("Default")
	if defaultTbl == nil {
		return result, nil
	}

	for _, entry := range defaultTbl.Entries {
		keyStr := entry.Key.String()
		// Player accounts start with '@'
		if !strings.HasPrefix(keyStr, "@") || entry.Value.Kind != LuaTableKind {
			continue
		}

		accountName := keyStr
		accTbl := entry.Value.Table()
		if accTbl == nil {
			continue
		}

		if _, exists := result[accountName]; !exists {
			result[accountName] = make(map[string]CharacterScopeInfo)
		}

		for _, accEntry := range accTbl.Entries {
			fieldKey := accEntry.Key.String()

			// Check for $LastCharacterName
			if strings.EqualFold(fieldKey, "$LastCharacterName") {
				rawChar := accEntry.Value.String()
				charName := CleanCharacterName(rawChar)
				if charName != "" && !strings.HasPrefix(charName, "$") {
					result[accountName][charName] = CharacterScopeInfo{
						Name:        charName,
						AccountName: accountName,
					}
				}
				continue
			}

			// Character tables are subtables not starting with '$' or '@'
			if accEntry.Value.Kind == LuaTableKind && !strings.HasPrefix(fieldKey, "$") && !strings.HasPrefix(fieldKey, "@") {
				charName := CleanCharacterName(fieldKey)
				if charName != "" && !strings.HasPrefix(charName, "$") {
					result[accountName][charName] = CharacterScopeInfo{
						Name:        charName,
						AccountName: accountName,
					}
				}
			}
		}
	}

	return result, nil
}

// ScanSavedVariablesForAccounts inspects an arbitrary SavedVariables file to discover
// accounts and associated character names.
func ScanSavedVariablesForAccounts(filePath string) (map[string]map[string]CharacterScopeInfo, error) {
	tables, err := ParseSavedVariablesFile(filePath)
	if err != nil {
		return nil, err
	}

	result := make(map[string]map[string]CharacterScopeInfo)

	for _, root := range tables {
		for _, entry := range root.Entries {
			keyStr := entry.Key.String()
			if strings.HasPrefix(keyStr, "@") && entry.Value.Kind == LuaTableKind {
				accName := keyStr
				accTbl := entry.Value.Table()
				if accTbl == nil {
					continue
				}

				if _, exists := result[accName]; !exists {
					result[accName] = make(map[string]CharacterScopeInfo)
				}

				if lastChar, ok := accTbl.GetString("$LastCharacterName"); ok {
					cleanName := CleanCharacterName(lastChar)
					if cleanName != "" && !strings.HasPrefix(cleanName, "$") {
						result[accName][cleanName] = CharacterScopeInfo{
							Name:        cleanName,
							AccountName: accName,
						}
					}
				}
			}
		}
	}

	return result, nil
}

// ReporterErrorEntry represents a parsed Lua runtime error captured by !MundusReporter.
type ReporterErrorEntry struct {
	Message        string
	Timestamp      int64
	Count          int
	SuspectedAddon string
}

// ExtractSuspectedAddon determines the addon name from a Lua error message stack line without regex.
func ExtractSuspectedAddon(msg string) string {
	lower := strings.ToLower(msg)
	idx := strings.Index(lower, "addons/")
	if idx == -1 {
		return ""
	}

	start := idx + len("addons/")
	rest := msg[start:]
	slashIdx := strings.IndexByte(rest, '/')
	if slashIdx == -1 {
		return rest
	}
	return rest[:slashIdx]
}

// ParseReporterSavedVars parses !MundusReporter.lua and extracts error log entries.
func ParseReporterSavedVars(svPath string) ([]ReporterErrorEntry, error) {
	filePath := filepath.Join(svPath, "!MundusReporter.lua")
	tables, err := ParseSavedVariablesFile(filePath)
	if err != nil {
		return nil, err
	}

	var root *LuaTable
	if tbl, ok := tables["MundusReporter_SavedVars"]; ok {
		root = tbl
	} else {
		for _, tbl := range tables {
			root = tbl
			break
		}
	}

	if root == nil {
		return nil, nil
	}

	errorsTbl := root.GetTable("Errors")
	if errorsTbl == nil {
		return nil, nil
	}

	var entries []ReporterErrorEntry
	for _, entry := range errorsTbl.Entries {
		if entry.Value.Kind != LuaTableKind {
			continue
		}
		itemTbl := entry.Value.Table()
		msg, _ := itemTbl.GetString("message")
		if msg == "" {
			msg = entry.Key.String()
		}
		ts, _ := itemTbl.GetInt("timestamp")
		countVal, _ := itemTbl.GetInt("count")

		entries = append(entries, ReporterErrorEntry{
			Message:        msg,
			Timestamp:      ts,
			Count:          int(countVal),
			SuspectedAddon: ExtractSuspectedAddon(msg),
		})
	}

	return entries, nil
}

// InspectorHookCaller represents a caller entry recorded by !MundusInspector.
type InspectorHookCaller struct {
	Addon     string
	Line      string
	Count     int
	Timestamp int64
}

// InspectorHookCollision represents a ZO hook collision recorded by !MundusInspector.
type InspectorHookCollision struct {
	Target  string
	Type    string
	Callers []InspectorHookCaller
}

// ParseInspectorSavedVars parses !MundusInspector.lua and extracts ZO hook collisions.
func ParseInspectorSavedVars(svPath string) ([]InspectorHookCollision, error) {
	filePath := filepath.Join(svPath, "!MundusInspector.lua")
	tables, err := ParseSavedVariablesFile(filePath)
	if err != nil {
		return nil, err
	}

	var root *LuaTable
	if tbl, ok := tables["MundusInspector_SavedVars"]; ok {
		root = tbl
	} else {
		for _, tbl := range tables {
			root = tbl
			break
		}
	}

	if root == nil {
		return nil, nil
	}

	hooksTbl := root.GetTable("Hooks")
	if hooksTbl == nil {
		return nil, nil
	}

	var collisions []InspectorHookCollision
	for _, hookEntry := range hooksTbl.Entries {
		if hookEntry.Value.Kind != LuaTableKind {
			continue
		}
		itemTbl := hookEntry.Value.Table()
		target, _ := itemTbl.GetString("target")
		hType, _ := itemTbl.GetString("type")

		var callers []InspectorHookCaller
		callersTbl := itemTbl.GetTable("callers")
		if callersTbl != nil {
			for _, callerEntry := range callersTbl.Entries {
				if callerEntry.Value.Kind != LuaTableKind {
					continue
				}
				cTbl := callerEntry.Value.Table()
				addon, _ := cTbl.GetString("addon")
				line, _ := cTbl.GetString("line")
				count, _ := cTbl.GetInt("count")
				ts, _ := cTbl.GetInt("timestamp")

				callers = append(callers, InspectorHookCaller{
					Addon:     addon,
					Line:      line,
					Count:     int(count),
					Timestamp: ts,
				})
			}
		}

		collisions = append(collisions, InspectorHookCollision{
			Target:  target,
			Type:    hType,
			Callers: callers,
		})
	}

	return collisions, nil
}

// ParseProfilerSavedVars parses !MundusProfiler.lua and extracts addon load durations in milliseconds.
func ParseProfilerSavedVars(svPath string) (map[string]int64, error) {
	filePath := filepath.Join(svPath, "!MundusProfiler.lua")
	data, err := os.ReadFile(filePath)
	if err != nil {
		return nil, err
	}

	content := string(data)
	tables, err := ParseSavedVariables(strings.NewReader(content))
	if err != nil || len(tables) == 0 {
		// If the file contains bare table entries like `["MyAddon"] = 120`, wrap in a table constructor
		wrapped := "_MundusProfiler_Wrapped = {\n" + content + "\n}"
		if wrappedTables, wrapErr := ParseSavedVariables(strings.NewReader(wrapped)); wrapErr == nil {
			tables = wrappedTables
		} else if err != nil {
			return nil, err
		}
	}

	result := make(map[string]int64)
	for _, root := range tables {
		for _, entry := range root.Entries {
			addon := entry.Key.String()
			if entry.Value.Kind == LuaNumber {
				result[addon] = entry.Value.IntVal
			}
		}
	}

	return result, nil
}
