package manager

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"gitlab.com/bherville/mundus/libs/core/domain"
)

// GenerateDiagnosticsBundle gathers diagnostic data from all tabs and environmental context.
func (m *AddonManager) GenerateDiagnosticsBundle() (*domain.DiagnosticsBundle, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return nil, fmt.Errorf("failed to get config: %w", err)
	}

	installed, err := m.storer.ListInstalled()
	if err != nil {
		return nil, fmt.Errorf("failed to list installed addons: %w", err)
	}

	svPath := cfg.SavedVariablesPath
	if svPath == "" && cfg.AddonPath != "" {
		svPath = filepath.Join(filepath.Dir(cfg.AddonPath), "SavedVariables")
	}

	var totalEnabled int
	var profilerInstalled, reporterInstalled, inspectorInstalled bool
	for _, a := range installed {
		if a.IsEnabled {
			totalEnabled++
		}
		switch a.Metadata.ID {
		case "mundus:mundus-profiler", "mundus-profiler":
			profilerInstalled = true
		case "mundus:mundus-reporter", "mundus-reporter":
			reporterInstalled = true
		case "mundus:mundus-inspector", "mundus-inspector":
			inspectorInstalled = true
		}
	}

	// 1. Load Impact
	loadMetrics, err := m.AnalyzeLoadImpact()
	if err != nil {
		loadMetrics = make(map[string]domain.LoadMetrics)
	}

	var totalScore int
	for _, a := range installed {
		if a.IsEnabled {
			folderName := filepath.Base(a.InstalledPath)
			if lm, ok := loadMetrics[folderName]; ok {
				totalScore += lm.ImpactScore
			}
		}
	}

	// 2. Error Logs
	errorLogs, err := m.GetErrorLogs()
	if err != nil {
		errorLogs = []domain.ErrorLogEntry{}
	}

	// Sort error logs newest first by default
	sort.Slice(errorLogs, func(i, j int) bool {
		return errorLogs[i].Timestamp > errorLogs[j].Timestamp
	})

	// 3. Hook Collisions
	hookCollisions, err := m.GetHookCollisions()
	if err != nil {
		hookCollisions = []domain.HookCollision{}
	}

	// 4. Runtime Performance
	runtimePerf, err := m.GetRuntimePerformance()
	if err != nil {
		runtimePerf = nil
	}

	bundle := &domain.DiagnosticsBundle{
		ExportedAt: time.Now().UTC(),
		SystemInfo: domain.DiagnosticSystemInfo{
			AddonPath:          cfg.AddonPath,
			SavedVariablesPath: svPath,
			TotalInstalled:     len(installed),
			TotalEnabled:       totalEnabled,
			ProfilerInstalled:  profilerInstalled,
			ReporterInstalled:  reporterInstalled,
			InspectorInstalled: inspectorInstalled,
		},
		TotalScore:         totalScore,
		LoadMetrics:        loadMetrics,
		ErrorLogs:          errorLogs,
		HookCollisions:     hookCollisions,
		RuntimePerformance: runtimePerf,
	}

	return bundle, nil
}

// FormatDiagnosticsMarkdown converts a diagnostics bundle into structured Markdown optimized for AI agents.
func (m *AddonManager) FormatDiagnosticsMarkdown(bundle *domain.DiagnosticsBundle) string {
	if bundle == nil {
		return "# Mundus Performance & Diagnostics Report\n\nNo diagnostic data available.\n"
	}

	var sb strings.Builder

	sb.WriteString("# Mundus Performance & Diagnostics Report\n\n")
	sb.WriteString(fmt.Sprintf("*Exported at: %s*\n\n", bundle.ExportedAt.Format(time.RFC3339)))

	// System Environment
	sb.WriteString("## System Environment\n\n")
	sb.WriteString(fmt.Sprintf("- **Total Addons**: %d installed (%d enabled)\n", bundle.SystemInfo.TotalInstalled, bundle.SystemInfo.TotalEnabled))
	sb.WriteString(fmt.Sprintf("- **Total Load Impact Score**: %d\n", bundle.TotalScore))
	if bundle.SystemInfo.AddonPath != "" {
		sb.WriteString(fmt.Sprintf("- **Addons Directory**: `%s`\n", bundle.SystemInfo.AddonPath))
	}
	if bundle.SystemInfo.SavedVariablesPath != "" {
		sb.WriteString(fmt.Sprintf("- **SavedVariables Directory**: `%s`\n", bundle.SystemInfo.SavedVariablesPath))
	}
	sb.WriteString(fmt.Sprintf("- **Mundus Profiler Companion**: %s\n", formatCompanionStatus(bundle.SystemInfo.ProfilerInstalled)))
	sb.WriteString(fmt.Sprintf("- **Mundus Reporter Companion**: %s\n", formatCompanionStatus(bundle.SystemInfo.ReporterInstalled)))
	sb.WriteString(fmt.Sprintf("- **Mundus Inspector Companion**: %s\n\n", formatCompanionStatus(bundle.SystemInfo.InspectorInstalled)))

	// Load Impact Analysis
	sb.WriteString("## 1. Load Impact Analysis\n\n")
	if len(bundle.LoadMetrics) == 0 {
		sb.WriteString("No load metrics available.\n\n")
	} else {
		type row struct {
			folder string
			domain.LoadMetrics
		}
		var rows []row
		for k, v := range bundle.LoadMetrics {
			rows = append(rows, row{folder: k, LoadMetrics: v})
		}
		sort.Slice(rows, func(i, j int) bool {
			return rows[i].ImpactScore > rows[j].ImpactScore
		})

		sb.WriteString("| Addon Folder | Impact Level | Impact Score | SavedVariables (KB) | Lua Files | Measured Load (ms) |\n")
		sb.WriteString("|---|---|---|---|---|---|\n")
		for _, r := range rows {
			measured := "N/A"
			if r.MeasuredLoadMs != nil {
				measured = fmt.Sprintf("%d ms", *r.MeasuredLoadMs)
			}
			svKB := float64(r.SVSizeBytes) / 1024.0
			sb.WriteString(fmt.Sprintf("| `%s` | **%s** | %d | %.1f KB | %d | %s |\n",
				r.folder, r.ImpactLevel, r.ImpactScore, svKB, r.LuaFileCount, measured))
		}
		sb.WriteString("\n")
	}

	// Error Logs
	sb.WriteString(fmt.Sprintf("## 2. Lua Runtime Error Logs (%d recorded)\n\n", len(bundle.ErrorLogs)))
	if len(bundle.ErrorLogs) == 0 {
		sb.WriteString("No runtime Lua errors recorded. Interface is clean.\n\n")
	} else {
		for i, errEntry := range bundle.ErrorLogs {
			addon := errEntry.SuspectedAddon
			if addon == "" {
				addon = "System / Unknown"
			}
			t := time.Unix(errEntry.Timestamp, 0).UTC()
			sb.WriteString(fmt.Sprintf("### Error #%d: %s (x%d occurrences)\n\n", i+1, addon, errEntry.Count))
			sb.WriteString(fmt.Sprintf("- **Last Occurred**: %s (UTC)\n", t.Format("2006-01-02 15:04:05 UTC")))
			sb.WriteString(fmt.Sprintf("- **Occurrence Count**: %d\n", errEntry.Count))
			sb.WriteString(fmt.Sprintf("- **Suspected Addon**: `%s`\n\n", addon))
			sb.WriteString("```lua\n")
			sb.WriteString(strings.TrimSpace(errEntry.Message))
			sb.WriteString("\n```\n\n")
		}
	}

	// Hook Collisions
	sb.WriteString(fmt.Sprintf("## 3. Hook Collisions & Audit (%d entries)\n\n", len(bundle.HookCollisions)))
	if len(bundle.HookCollisions) == 0 {
		sb.WriteString("No hook registrations or collisions recorded.\n\n")
	} else {
		for i, hook := range bundle.HookCollisions {
			isConflict := len(hook.Callers) > 1
			status := "Normal"
			if isConflict {
				status = "⚠️ Collision Conflict!"
			}
			sb.WriteString(fmt.Sprintf("### Hook #%d: `%s` (%s) - %s\n\n", i+1, hook.Target, hook.Type, status))
			sb.WriteString(fmt.Sprintf("- **Target Function**: `%s`\n", hook.Target))
			sb.WriteString(fmt.Sprintf("- **Hook Type**: `%s`\n", hook.Type))
			sb.WriteString(fmt.Sprintf("- **Callers Count**: %d\n", len(hook.Callers)))
			sb.WriteString("- **Callers**:\n")
			for _, caller := range hook.Callers {
				cTime := time.Unix(caller.Timestamp, 0).UTC().Format("2006-01-02 15:04:05")
				sb.WriteString(fmt.Sprintf("  - **`%s`** (x%d, last: %s):\n", caller.Addon, caller.Count, cTime))
				sb.WriteString(fmt.Sprintf("    `%s`\n", caller.Line))
			}
			sb.WriteString("\n")
		}
	}

	// Runtime Performance & Frame Spikes
	sb.WriteString("## 4. Runtime Performance & Frame Spikes\n\n")
	if bundle.RuntimePerformance == nil || (bundle.RuntimePerformance.TotalSpikes == 0 && len(bundle.RuntimePerformance.AddonSummaries) == 0 && len(bundle.RuntimePerformance.Trends) == 0) {
		sb.WriteString("No runtime performance telemetry recorded.\n\n")
	} else {
		rp := bundle.RuntimePerformance
		modeLabel := "Manual"
		if rp.Settings.Continuous {
			modeLabel = "Continuous"
		}
		sb.WriteString(fmt.Sprintf("- **Monitoring Mode**: %s (Threshold: %d ms)\n", modeLabel, rp.Settings.SpikeThresholdMs))
		sb.WriteString(fmt.Sprintf("- **Total Spikes**: %d (Worst: %.1f ms)\n", rp.TotalSpikes, rp.WorstSpikeMs))
		if rp.AvgFrameMs > 0 {
			sb.WriteString(fmt.Sprintf("- **Average Frame Time**: %.1f ms (%.0f FPS)\n", rp.AvgFrameMs, 1000.0/rp.AvgFrameMs))
		}
		if rp.TopCulpritAddon != "" {
			sb.WriteString(fmt.Sprintf("- **Top Suspected Addon**: `%s`\n", rp.TopCulpritAddon))
		}
		sb.WriteString("\n")

		if len(rp.AddonSummaries) > 0 {
			sb.WriteString("### Top Runtime Addons\n\n")
			sb.WriteString("| Addon | Spikes | Max (ms) | Total (ms) | Avg (ms) | Calls | Top Event |\n")
			sb.WriteString("|---|---|---|---|---|---|---|\n")
			limit := len(rp.AddonSummaries)
			if limit > 15 {
				limit = 15
			}
			for _, a := range rp.AddonSummaries[:limit] {
				topEv := a.TopEvent
				if topEv == "" {
					topEv = "-"
				}
				sb.WriteString(fmt.Sprintf("| `%s` | %d | %.1f | %.1f | %.2f | %d | `%s` |\n",
					a.Addon, a.SpikeCount, a.MaxMs, a.TotalMs, a.AvgMs, a.CallCount, topEv))
			}
			sb.WriteString("\n")
		}

		if len(rp.Spikes) > 0 {
			sb.WriteString("### Recent Frame Spikes\n\n")
			limit := len(rp.Spikes)
			if limit > 15 {
				limit = 15
			}
			for i, sp := range rp.Spikes[:limit] {
				tStr := time.Unix(sp.Timestamp, 0).UTC().Format("2006-01-02 15:04:05 UTC")
				zone := sp.Zone
				if zone == "" {
					zone = "Unknown Zone"
				}
				combatTag := "Out of Combat"
				if sp.InCombat {
					combatTag = "In Combat"
				}
				sb.WriteString(fmt.Sprintf("#### Spike #%d: %.1f ms at %s (%s, %s)\n\n", i+1, sp.FrameMs, tStr, zone, combatTag))
				sb.WriteString(fmt.Sprintf("- **Breakdown**: Attributed %.1f ms | Unattributed/Engine %.1f ms | GC Delta %.1f KB\n", sp.AttributedMs, sp.UnattributedMs, sp.GCDeltaKb))
				if len(sp.Contributors) > 0 {
					sb.WriteString("- **Contributors**:\n")
					for _, c := range sp.Contributors {
						sb.WriteString(fmt.Sprintf("  - `%s`: `%.1f ms` (%s `%s`, x%d)\n", c.Addon, c.DurationMs, c.SourceType, c.EventName, c.Calls))
					}
				}
				if len(sp.SuspectedAddons) > 0 {
					var parts []string
					for _, s := range sp.SuspectedAddons {
						parts = append(parts, fmt.Sprintf("`%s` (%s in `%s`)", s.Addon, strings.Join(s.Events, ", "), s.SampleFile))
					}
					sb.WriteString(fmt.Sprintf("- **Suspected Enabled Addons (Static Event Match)**: %s\n", strings.Join(parts, ", ")))
				}
				sb.WriteString("\n")
			}
		}
	}

	return sb.String()
}

// FormatDiagnosticsJSON serializes a bundle into indented JSON bytes.
func (m *AddonManager) FormatDiagnosticsJSON(bundle *domain.DiagnosticsBundle) ([]byte, error) {
	return json.MarshalIndent(bundle, "", "  ")
}

// GenerateDiagnosticsReport builds and formats the canonical diagnostics report in "markdown" or "json".
func (m *AddonManager) GenerateDiagnosticsReport(format string) (string, error) {
	bundle, err := m.GenerateDiagnosticsBundle()
	if err != nil {
		return "", fmt.Errorf("failed to generate diagnostics bundle: %w", err)
	}

	if strings.ToLower(strings.TrimSpace(format)) == "json" {
		jsonData, err := m.FormatDiagnosticsJSON(bundle)
		if err != nil {
			return "", fmt.Errorf("failed to format json: %w", err)
		}
		return string(jsonData), nil
	}

	return m.FormatDiagnosticsMarkdown(bundle), nil
}

// ClearErrorLogs truncates or empties the !MundusReporter.lua SavedVariables file.
func (m *AddonManager) ClearErrorLogs() error {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return err
	}
	svPath := cfg.SavedVariablesPath
	if svPath == "" && cfg.AddonPath != "" {
		svPath = filepath.Join(filepath.Dir(cfg.AddonPath), "SavedVariables")
	}
	if svPath == "" {
		return fmt.Errorf("saved variables path not configured")
	}

	filePath := filepath.Join(svPath, "!MundusReporter.lua")
	if _, err := os.Stat(filePath); os.IsNotExist(err) {
		return nil // Nothing to clear
	}

	emptyLua := `MundusReporter_SavedVars =
{
    ["Errors"] = 
    {
    },
}
`
	return os.WriteFile(filePath, []byte(emptyLua), 0644)
}

// ClearHookCollisions truncates or empties the !MundusInspector.lua SavedVariables file.
func (m *AddonManager) ClearHookCollisions() error {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return err
	}
	svPath := cfg.SavedVariablesPath
	if svPath == "" && cfg.AddonPath != "" {
		svPath = filepath.Join(filepath.Dir(cfg.AddonPath), "SavedVariables")
	}
	if svPath == "" {
		return fmt.Errorf("saved variables path not configured")
	}

	filePath := filepath.Join(svPath, "!MundusInspector.lua")
	if _, err := os.Stat(filePath); os.IsNotExist(err) {
		return nil // Nothing to clear
	}

	emptyLua := `MundusInspector_SavedVars =
{
    ["Hooks"] = 
    {
    },
}
`
	return os.WriteFile(filePath, []byte(emptyLua), 0644)
}

func formatCompanionStatus(installed bool) string {
	if installed {
		return "Installed & Active"
	}
	return "Not Installed"
}
