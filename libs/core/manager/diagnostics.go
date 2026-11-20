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
		TotalScore:     totalScore,
		LoadMetrics:    loadMetrics,
		ErrorLogs:      errorLogs,
		HookCollisions: hookCollisions,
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
