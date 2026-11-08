package cli

import (
	"fmt"
	"os"
	"sort"
	"strings"
	"time"

	"github.com/spf13/cobra"
	"gitlab.com/bherville/mundus/libs/core/domain"
)

var diagnosticsCmd = &cobra.Command{
	Use:   "diagnostics",
	Short: "Inspect performance impact, error logs, and hook conflicts",
	Long:  "Commands to view addon load metrics, inspect runtime Lua error logs, audit hook collisions, and export AI diagnostic reports.",
}

var diagnosticsLoadCmd = &cobra.Command{
	Use:   "load",
	Short: "Analyze load impact metrics for installed addons",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		metrics, err := ctx.AddonManager.AnalyzeLoadImpact()
		if err != nil {
			PrintError(err)
			return
		}

		if len(metrics) == 0 {
			fmt.Fprintln(OutWriter, "No addons installed or metrics available.")
			return
		}

		type entry struct {
			folder string
			domain.LoadMetrics
		}
		var entries []entry
		for k, v := range metrics {
			entries = append(entries, entry{folder: k, LoadMetrics: v})
		}
		sort.Slice(entries, func(i, j int) bool {
			return entries[i].ImpactScore > entries[j].ImpactScore
		})

		headers := []string{"FOLDER", "LEVEL", "SCORE", "SAVEDVARS", "LUA FILES", "MEASURED"}
		var rows [][]string
		for _, e := range entries {
			measured := "N/A"
			if e.MeasuredLoadMs != nil {
				measured = fmt.Sprintf("%d ms", *e.MeasuredLoadMs)
			}
			svKB := fmt.Sprintf("%.1f KB", float64(e.SVSizeBytes)/1024.0)
			rows = append(rows, []string{
				e.folder,
				e.ImpactLevel,
				fmt.Sprintf("%d", e.ImpactScore),
				svKB,
				fmt.Sprintf("%d", e.LuaFileCount),
				measured,
			})
		}

		if err := Print(metrics, headers, rows); err != nil {
			PrintError(err)
		}
	},
}

var diagnosticsErrorsCmd = &cobra.Command{
	Use:   "errors",
	Short: "List recorded in-game Lua error logs",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		sortBy, _ := cmd.Flags().GetString("sort")
		order, _ := cmd.Flags().GetString("order")

		logs, err := ctx.AddonManager.GetErrorLogs()
		if err != nil {
			PrintError(err)
			return
		}

		if len(logs) == 0 {
			fmt.Fprintln(OutWriter, "No runtime errors recorded.")
			return
		}

		// Sort
		sort.Slice(logs, func(i, j int) bool {
			if strings.ToLower(sortBy) == "count" {
				if strings.ToLower(order) == "asc" {
					return logs[i].Count < logs[j].Count
				}
				return logs[i].Count > logs[j].Count
			}
			// default: date/timestamp
			if strings.ToLower(order) == "asc" {
				return logs[i].Timestamp < logs[j].Timestamp
			}
			return logs[i].Timestamp > logs[j].Timestamp
		})

		headers := []string{"SUSPECTED ADDON", "COUNT", "LAST OCCURRED", "ERROR PREVIEW"}
		var rows [][]string
		for _, l := range logs {
			addon := l.SuspectedAddon
			if addon == "" {
				addon = "Unknown"
			}
			tStr := time.Unix(l.Timestamp, 0).UTC().Format("2006-01-02 15:04:05")
			preview := strings.Split(strings.TrimSpace(l.Message), "\n")[0]
			if len(preview) > 60 {
				preview = preview[:57] + "..."
			}
			rows = append(rows, []string{
				addon,
				fmt.Sprintf("%d", l.Count),
				tStr,
				preview,
			})
		}

		if err := Print(logs, headers, rows); err != nil {
			PrintError(err)
		}
	},
}

var diagnosticsHooksCmd = &cobra.Command{
	Use:   "hooks",
	Short: "Audit recorded hook registrations and collisions",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		hooks, err := ctx.AddonManager.GetHookCollisions()
		if err != nil {
			PrintError(err)
			return
		}

		if len(hooks) == 0 {
			fmt.Fprintln(OutWriter, "No hook registrations or collisions recorded.")
			return
		}

		headers := []string{"TARGET FUNCTION", "TYPE", "CALLERS", "CONFLICT"}
		var rows [][]string
		for _, h := range hooks {
			isConflict := len(h.Callers) > 1
			conflictStr := "No"
			if isConflict {
				conflictStr = "YES"
			}
			var callerSummary []string
			for _, c := range h.Callers {
				callerSummary = append(callerSummary, fmt.Sprintf("%s(x%d)", c.Addon, c.Count))
			}
			rows = append(rows, []string{
				h.Target,
				h.Type,
				strings.Join(callerSummary, ", "),
				conflictStr,
			})
		}

		if err := Print(hooks, headers, rows); err != nil {
			PrintError(err)
		}
	},
}

var diagnosticsExportCmd = &cobra.Command{
	Use:   "export",
	Short: "Export a unified AI diagnostic report (Markdown or JSON)",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		format, _ := cmd.Flags().GetString("format")
		filePath, _ := cmd.Flags().GetString("file")

		bundle, err := ctx.AddonManager.GenerateDiagnosticsBundle()
		if err != nil {
			PrintError(err)
			return
		}

		var output string
		if strings.ToLower(format) == "json" {
			data, err := ctx.AddonManager.FormatDiagnosticsJSON(bundle)
			if err != nil {
				PrintError(err)
				return
			}
			output = string(data)
		} else {
			output = ctx.AddonManager.FormatDiagnosticsMarkdown(bundle)
		}

		if filePath != "" {
			if err := os.WriteFile(filePath, []byte(output), 0644); err != nil {
				PrintError(fmt.Errorf("failed to write export file: %w", err))
				return
			}
			fmt.Fprintf(OutWriter, "Diagnostic report saved to: %s\n", filePath)
			return
		}

		fmt.Fprintln(OutWriter, output)
	},
}

var diagnosticsClearCmd = &cobra.Command{
	Use:   "clear",
	Short: "Clear recorded diagnostics telemetry history",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		targetType, _ := cmd.Flags().GetString("type")
		targetType = strings.ToLower(targetType)

		switch targetType {
		case "errors":
			if err := ctx.AddonManager.ClearErrorLogs(); err != nil {
				PrintError(err)
				return
			}
			fmt.Fprintln(OutWriter, "Error logs successfully cleared.")
		case "hooks":
			if err := ctx.AddonManager.ClearHookCollisions(); err != nil {
				PrintError(err)
				return
			}
			fmt.Fprintln(OutWriter, "Hook collisions successfully cleared.")
		case "all", "":
			if err := ctx.AddonManager.ClearErrorLogs(); err != nil {
				PrintError(err)
				return
			}
			if err := ctx.AddonManager.ClearHookCollisions(); err != nil {
				PrintError(err)
				return
			}
			fmt.Fprintln(OutWriter, "All diagnostics telemetry history successfully cleared.")
		default:
			PrintError(fmt.Errorf("invalid type %q (expected 'errors', 'hooks', or 'all')", targetType))
		}
	},
}

func init() {
	diagnosticsErrorsCmd.Flags().String("sort", "date", "Sort criteria: 'date' or 'count'")
	diagnosticsErrorsCmd.Flags().String("order", "desc", "Sort order: 'desc' or 'asc'")

	diagnosticsExportCmd.Flags().StringP("format", "F", "markdown", "Export format: 'markdown' or 'json'")
	diagnosticsExportCmd.Flags().StringP("file", "f", "", "File path to save the diagnostic report")

	diagnosticsClearCmd.Flags().StringP("type", "t", "all", "Telemetry to clear: 'errors', 'hooks', or 'all'")

	diagnosticsCmd.AddCommand(diagnosticsLoadCmd)
	diagnosticsCmd.AddCommand(diagnosticsErrorsCmd)
	diagnosticsCmd.AddCommand(diagnosticsHooksCmd)
	diagnosticsCmd.AddCommand(diagnosticsExportCmd)
	diagnosticsCmd.AddCommand(diagnosticsClearCmd)

	rootCmd.AddCommand(diagnosticsCmd)
}
