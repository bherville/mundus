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

// firstNonEmptyLine returns the first trimmed non-empty line in s.
func firstNonEmptyLine(s string) string {
	for _, line := range strings.Split(strings.ReplaceAll(s, "\r\n", "\n"), "\n") {
		if trimmed := strings.TrimSpace(line); trimmed != "" {
			return trimmed
		}
	}
	return ""
}

// isIgnoredReporterError returns true for known intentional, benign startup
// probe errors (such as LibDebugLogger's TimeSync.lua timestamp calibration)
// that !MundusReporter intercepts before the originating library suppresses them.
func isIgnoredReporterError(message string) bool {
	firstLine := firstNonEmptyLine(message)
	if firstLine == "" {
		return false
	}
	normalized := strings.ReplaceAll(strings.ToLower(firstLine), "\\", "/")
	return strings.Contains(normalized, "libdebuglogger/timesync.lua") &&
		strings.Contains(normalized, "time sync")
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
		if isIgnoredReporterError(msg) {
			continue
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
			if addon == "Runtime" {
				continue
			}
			if addon == "LastLoadTimes" && entry.Value.Kind == LuaTableKind {
				for _, loadEntry := range entry.Value.Table().Entries {
					if loadEntry.Value.Kind == LuaNumber {
						result[loadEntry.Key.String()] = loadEntry.Value.IntVal
					}
				}
				continue
			}
			if entry.Value.Kind == LuaNumber {
				result[addon] = entry.Value.IntVal
			}
		}
	}

	return result, nil
}

// ProfilerRuntimeSettings represents parsed !MundusProfiler runtime settings.
type ProfilerRuntimeSettings struct {
	Continuous       bool
	SpikeThresholdMs int64
	MaxStoredSpikes  int
	TrendIntervalSec int
}

// ProfilerRuntimeSession represents a parsed monitoring session summary.
type ProfilerRuntimeSession struct {
	Mode             string
	StartedAt        int64
	EndedAt          int64
	SpikeThresholdMs int64
	TotalFrames      int64
	SpikeFrames      int64
	AvgFrameMs       float64
	MaxFrameMs       float64
}

// ProfilerRuntimeEventMetric represents parsed per-event addon timings.
type ProfilerRuntimeEventMetric struct {
	EventName  string
	SourceType string
	TotalMs    float64
	CallCount  int64
	MaxMs      float64
	SpikeCount int
}

// ProfilerRuntimeAddonSummary represents parsed runtime metrics for a single addon.
type ProfilerRuntimeAddonSummary struct {
	Addon      string
	TotalMs    float64
	CallCount  int64
	MaxMs      float64
	SpikeCount int
	LastSeenAt int64
	Events     []ProfilerRuntimeEventMetric
}

// ProfilerRuntimeSpikeContributor represents a parsed spike contributor slice.
type ProfilerRuntimeSpikeContributor struct {
	Addon      string
	SourceType string
	EventName  string
	DurationMs float64
	Calls      int
}

// ProfilerRuntimeSpike represents a parsed frame spike record.
type ProfilerRuntimeSpike struct {
	Timestamp      int64
	GameTimeMs     int64
	FrameMs        float64
	AttributedMs   float64
	UnattributedMs float64
	GCDeltaKb      float64
	MemoryKb       float64
	Zone           string
	InCombat       bool
	Contributors   []ProfilerRuntimeSpikeContributor
}

// ProfilerRuntimeTrendAddon represents a top addon inside a trend bucket.
type ProfilerRuntimeTrendAddon struct {
	Addon      string
	TotalMs    float64
	SpikeCount int
}

// ProfilerRuntimeTrendPoint represents a parsed rolling trend bucket.
type ProfilerRuntimeTrendPoint struct {
	Timestamp  int64
	AvgFrameMs float64
	MaxFrameMs float64
	SpikeCount int
	FrameCount int
	MemoryKb   float64
	TopAddons  []ProfilerRuntimeTrendAddon
}

// ProfilerRuntimeData holds all parsed runtime telemetry from !MundusProfiler.lua.
type ProfilerRuntimeData struct {
	Settings    ProfilerRuntimeSettings
	Sessions    []ProfilerRuntimeSession
	Addons      []ProfilerRuntimeAddonSummary
	Spikes      []ProfilerRuntimeSpike
	Trends      []ProfilerRuntimeTrendPoint
	LastUpdated int64
}

func defaultProfilerRuntimeSettings() ProfilerRuntimeSettings {
	return ProfilerRuntimeSettings{
		Continuous:       false,
		SpikeThresholdMs: 50,
		MaxStoredSpikes:  200,
		TrendIntervalSec: 60,
	}
}

func findProfilerRuntimeTable(tables map[string]*LuaTable) *LuaTable {
	var root *LuaTable
	if tbl, ok := tables["MundusProfiler_SavedVars"]; ok {
		root = tbl
	} else {
		for _, tbl := range tables {
			root = tbl
			break
		}
	}
	if root == nil {
		return nil
	}

	if rt := root.GetTable("Runtime"); rt != nil {
		return rt
	}

	// Support ZO_SavedVars nested layout: Default -> @Account -> $AccountWide (or character) -> Runtime
	if defaultTbl := root.GetTable("Default"); defaultTbl != nil {
		for _, accEntry := range defaultTbl.Entries {
			accTbl := accEntry.Value.Table()
			if accTbl == nil {
				continue
			}
			if acctWide := accTbl.GetTable("$AccountWide"); acctWide != nil {
				if rt := acctWide.GetTable("Runtime"); rt != nil {
					return rt
				}
			}
			for _, scopeEntry := range accTbl.Entries {
				if scopeTbl := scopeEntry.Value.Table(); scopeTbl != nil {
					if rt := scopeTbl.GetTable("Runtime"); rt != nil {
						return rt
					}
				}
			}
		}
	}

	return nil
}

// ParseProfilerRuntimeSavedVars parses !MundusProfiler.lua and extracts runtime performance telemetry.
func ParseProfilerRuntimeSavedVars(svPath string) (*ProfilerRuntimeData, error) {
	result := &ProfilerRuntimeData{
		Settings: defaultProfilerRuntimeSettings(),
	}

	filePath := filepath.Join(svPath, "!MundusProfiler.lua")
	if _, err := os.Stat(filePath); os.IsNotExist(err) {
		return result, nil
	}

	tables, err := ParseSavedVariablesFile(filePath)
	if err != nil {
		return nil, err
	}

	rt := findProfilerRuntimeTable(tables)
	if rt == nil {
		return result, nil
	}

	if lastUpdated, ok := rt.GetInt("LastUpdated"); ok {
		result.LastUpdated = lastUpdated
	}

	if settingsTbl := rt.GetTable("Settings"); settingsTbl != nil {
		if cont, ok := settingsTbl.GetBool("continuous"); ok {
			result.Settings.Continuous = cont
		}
		if thresh, ok := settingsTbl.GetInt("spikeThresholdMs"); ok && thresh > 0 {
			result.Settings.SpikeThresholdMs = thresh
		}
		if maxSpikes, ok := settingsTbl.GetInt("maxStoredSpikes"); ok && maxSpikes > 0 {
			result.Settings.MaxStoredSpikes = int(maxSpikes)
		}
		if interval, ok := settingsTbl.GetInt("trendIntervalSec"); ok && interval > 0 {
			result.Settings.TrendIntervalSec = int(interval)
		}
	}

	if sessionsTbl := rt.GetTable("Sessions"); sessionsTbl != nil {
		for _, entry := range sessionsTbl.Entries {
			sTbl := entry.Value.Table()
			if sTbl == nil {
				continue
			}
			mode, _ := sTbl.GetString("mode")
			startedAt, _ := sTbl.GetInt("startedAt")
			endedAt, _ := sTbl.GetInt("endedAt")
			thresh, _ := sTbl.GetInt("spikeThresholdMs")
			totalFrames, _ := sTbl.GetInt("totalFrames")
			spikeFrames, _ := sTbl.GetInt("spikeFrames")
			avgFrameMs, _ := sTbl.GetFloat("avgFrameMs")
			maxFrameMs, _ := sTbl.GetFloat("maxFrameMs")

			result.Sessions = append(result.Sessions, ProfilerRuntimeSession{
				Mode:             mode,
				StartedAt:        startedAt,
				EndedAt:          endedAt,
				SpikeThresholdMs: thresh,
				TotalFrames:      totalFrames,
				SpikeFrames:      spikeFrames,
				AvgFrameMs:       avgFrameMs,
				MaxFrameMs:       maxFrameMs,
			})
		}
	}

	if addonsTbl := rt.GetTable("Addons"); addonsTbl != nil {
		for _, entry := range addonsTbl.Entries {
			aTbl := entry.Value.Table()
			if aTbl == nil {
				continue
			}
			addonName, ok := aTbl.GetString("addon")
			if !ok || addonName == "" {
				addonName = entry.Key.String()
			}
			totalMs, _ := aTbl.GetFloat("totalMs")
			callCount, _ := aTbl.GetInt("callCount")
			maxMs, _ := aTbl.GetFloat("maxMs")
			spikeCount, _ := aTbl.GetInt("spikeCount")
			lastSeenAt, _ := aTbl.GetInt("lastSeenAt")

			var events []ProfilerRuntimeEventMetric
			if eventsTbl := aTbl.GetTable("events"); eventsTbl != nil {
				for _, evEntry := range eventsTbl.Entries {
					evTbl := evEntry.Value.Table()
					if evTbl == nil {
						continue
					}
					evName, ok := evTbl.GetString("eventName")
					if !ok || evName == "" {
						evName = evEntry.Key.String()
					}
					srcType, _ := evTbl.GetString("sourceType")
					evTotalMs, _ := evTbl.GetFloat("totalMs")
					evCalls, _ := evTbl.GetInt("callCount")
					evMaxMs, _ := evTbl.GetFloat("maxMs")
					evSpikes, _ := evTbl.GetInt("spikeCount")

					events = append(events, ProfilerRuntimeEventMetric{
						EventName:  evName,
						SourceType: srcType,
						TotalMs:    evTotalMs,
						CallCount:  evCalls,
						MaxMs:      evMaxMs,
						SpikeCount: int(evSpikes),
					})
				}
			}

			result.Addons = append(result.Addons, ProfilerRuntimeAddonSummary{
				Addon:      addonName,
				TotalMs:    totalMs,
				CallCount:  callCount,
				MaxMs:      maxMs,
				SpikeCount: int(spikeCount),
				LastSeenAt: lastSeenAt,
				Events:     events,
			})
		}
	}

	if spikesTbl := rt.GetTable("Spikes"); spikesTbl != nil {
		for _, entry := range spikesTbl.Entries {
			spTbl := entry.Value.Table()
			if spTbl == nil {
				continue
			}
			ts, _ := spTbl.GetInt("timestamp")
			gameMs, _ := spTbl.GetInt("gameTimeMs")
			frameMs, _ := spTbl.GetFloat("frameMs")
			attribMs, _ := spTbl.GetFloat("attributedMs")
			unattribMs, _ := spTbl.GetFloat("unattributedMs")
			gcDelta, _ := spTbl.GetFloat("gcDeltaKb")
			memKb, _ := spTbl.GetFloat("memoryKb")
			zone, _ := spTbl.GetString("zone")
			inCombat, _ := spTbl.GetBool("inCombat")

			var contributors []ProfilerRuntimeSpikeContributor
			if contribTbl := spTbl.GetTable("contributors"); contribTbl != nil {
				for _, cEntry := range contribTbl.Entries {
					cTbl := cEntry.Value.Table()
					if cTbl == nil {
						continue
					}
					cAddon, _ := cTbl.GetString("addon")
					cSrc, _ := cTbl.GetString("sourceType")
					cEv, _ := cTbl.GetString("eventName")
					cDur, _ := cTbl.GetFloat("durationMs")
					cCalls, _ := cTbl.GetInt("calls")

					contributors = append(contributors, ProfilerRuntimeSpikeContributor{
						Addon:      cAddon,
						SourceType: cSrc,
						EventName:  cEv,
						DurationMs: cDur,
						Calls:      int(cCalls),
					})
				}
			}

			result.Spikes = append(result.Spikes, ProfilerRuntimeSpike{
				Timestamp:      ts,
				GameTimeMs:     gameMs,
				FrameMs:        frameMs,
				AttributedMs:   attribMs,
				UnattributedMs: unattribMs,
				GCDeltaKb:      gcDelta,
				MemoryKb:       memKb,
				Zone:           zone,
				InCombat:       inCombat,
				Contributors:   contributors,
			})
		}
	}

	if trendsTbl := rt.GetTable("Trends"); trendsTbl != nil {
		for _, entry := range trendsTbl.Entries {
			tTbl := entry.Value.Table()
			if tTbl == nil {
				continue
			}
			ts, _ := tTbl.GetInt("timestamp")
			avgMs, _ := tTbl.GetFloat("avgFrameMs")
			maxMs, _ := tTbl.GetFloat("maxFrameMs")
			spikes, _ := tTbl.GetInt("spikeCount")
			frames, _ := tTbl.GetInt("frameCount")
			memKb, _ := tTbl.GetFloat("memoryKb")

			var topAddons []ProfilerRuntimeTrendAddon
			if topTbl := tTbl.GetTable("topAddons"); topTbl != nil {
				for _, taEntry := range topTbl.Entries {
					taTbl := taEntry.Value.Table()
					if taTbl == nil {
						continue
					}
					taAddon, _ := taTbl.GetString("addon")
					taMs, _ := taTbl.GetFloat("totalMs")
					taSpikes, _ := taTbl.GetInt("spikeCount")
					topAddons = append(topAddons, ProfilerRuntimeTrendAddon{
						Addon:      taAddon,
						TotalMs:    taMs,
						SpikeCount: int(taSpikes),
					})
				}
			}

			result.Trends = append(result.Trends, ProfilerRuntimeTrendPoint{
				Timestamp:  ts,
				AvgFrameMs: avgMs,
				MaxFrameMs: maxMs,
				SpikeCount: int(spikes),
				FrameCount: int(frames),
				MemoryKb:   memKb,
				TopAddons:  topAddons,
			})
		}
	}

	return result, nil
}
