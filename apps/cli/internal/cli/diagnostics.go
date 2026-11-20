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

var diagnosticsRuntimeCmd = &cobra.Command{
	Use:   "runtime",
	Short: "Inspect runtime addon performance, frame spikes, and trends",
	Run: func(cmd *cobra.Command, args []string) {
		ctx, err := InitContext()
		if err != nil {
			PrintError(err)
			return
		}

		view, _ := cmd.Flags().GetString("view")
		addonFilter, _ := cmd.Flags().GetString("addon")
		eventFilter, _ := cmd.Flags().GetString("event")
		minMs, _ := cmd.Flags().GetFloat64("min-ms")
		sortBy, _ := cmd.Flags().GetString("sort")
		limit, _ := cmd.Flags().GetInt("limit")

		perf, err := ctx.AddonManager.GetRuntimePerformance()
		if err != nil {
			PrintError(err)
			return
		}

		view = strings.ToLower(strings.TrimSpace(view))
		if view == "" {
			view = "summary"
		}
		addonQ := strings.ToLower(strings.TrimSpace(addonFilter))
		eventQ := strings.ToLower(strings.TrimSpace(eventFilter))
		sortKey := strings.ToLower(strings.TrimSpace(sortBy))

		switch view {
		case "summary":
			summaries := make([]domain.RuntimeAddonSummary, 0, len(perf.AddonSummaries))
			for _, a := range perf.AddonSummaries {
				if addonQ != "" && !strings.Contains(strings.ToLower(a.Addon), addonQ) {
					continue
				}
				summaries = append(summaries, a)
			}
			sort.Slice(summaries, func(i, j int) bool {
				switch sortKey {
				case "total":
					return summaries[i].TotalMs > summaries[j].TotalMs
				case "worst":
					return summaries[i].MaxMs > summaries[j].MaxMs
				default:
					if summaries[i].SpikeCount != summaries[j].SpikeCount {
						return summaries[i].SpikeCount > summaries[j].SpikeCount
					}
					return summaries[i].TotalMs > summaries[j].TotalMs
				}
			})
			if limit > 0 && len(summaries) > limit {
				summaries = summaries[:limit]
			}
			if len(summaries) == 0 && len(perf.Spikes) == 0 {
				fmt.Fprintln(OutWriter, "No runtime performance telemetry recorded.")
				return
			}
			headers := []string{"ADDON", "SPIKES", "MAX (MS)", "TOTAL (MS)", "AVG (MS)", "CALLS", "TOP EVENT"}
			var rows [][]string
			for _, a := range summaries {
				topEv := a.TopEvent
				if topEv == "" {
					topEv = "-"
				}
				rows = append(rows, []string{
					a.Addon,
					fmt.Sprintf("%d", a.SpikeCount),
					fmt.Sprintf("%.1f", a.MaxMs),
					fmt.Sprintf("%.1f", a.TotalMs),
					fmt.Sprintf("%.2f", a.AvgMs),
					fmt.Sprintf("%d", a.CallCount),
					topEv,
				})
			}
			filteredPerf := *perf
			filteredPerf.AddonSummaries = summaries
			if err := Print(&filteredPerf, headers, rows); err != nil {
				PrintError(err)
			}

		case "spikes":
			var spikes []domain.RuntimeSpike
			for _, sp := range perf.Spikes {
				if minMs > 0 && sp.FrameMs < minMs {
					continue
				}
				if addonQ != "" {
					matched := false
					for _, c := range sp.Contributors {
						if strings.Contains(strings.ToLower(c.Addon), addonQ) {
							matched = true
							break
						}
					}
					if !matched {
						for _, s := range sp.SuspectedAddons {
							if strings.Contains(strings.ToLower(s.Addon), addonQ) ||
								strings.Contains(strings.ToLower(s.AddonFolder), addonQ) {
								matched = true
								break
							}
						}
					}
					if !matched {
						continue
					}
				}
				if eventQ != "" {
					matched := false
					for _, c := range sp.Contributors {
						if strings.Contains(strings.ToLower(c.EventName), eventQ) {
							matched = true
							break
						}
					}
					if !matched {
						continue
					}
				}
				spikes = append(spikes, sp)
			}
			sort.Slice(spikes, func(i, j int) bool {
				if sortKey == "worst" {
					if spikes[i].FrameMs != spikes[j].FrameMs {
						return spikes[i].FrameMs > spikes[j].FrameMs
					}
				}
				if spikes[i].Timestamp != spikes[j].Timestamp {
					return spikes[i].Timestamp > spikes[j].Timestamp
				}
				return spikes[i].GameTimeMs > spikes[j].GameTimeMs
			})
			if limit > 0 && len(spikes) > limit {
				spikes = spikes[:limit]
			}
			if len(spikes) == 0 {
				fmt.Fprintln(OutWriter, "No matching frame spikes recorded.")
				return
			}
			headers := []string{"TIME (UTC)", "FRAME (MS)", "ADDON (MS)", "ZONE", "COMBAT", "CULPRIT ADDON", "TRIGGER EVENT"}
			var rows [][]string
			for _, sp := range spikes {
				tStr := time.Unix(sp.Timestamp, 0).UTC().Format("2006-01-02 15:04:05")
				culprit := "Engine/GC"
				trigger := "-"
				if len(sp.Contributors) > 0 {
					culprit = sp.Contributors[0].Addon
					trigger = sp.Contributors[0].EventName
				}
				if len(sp.SuspectedAddons) > 0 && (culprit == "Engine/GC" || culprit == "ESO Event" || culprit == "CALLBACK_MANAGER" || culprit == "SHARED_INVENTORY" || culprit == "DeferredTask") {
					culprit = sp.SuspectedAddons[0].Addon
					if len(sp.SuspectedAddons) > 1 {
						culprit = fmt.Sprintf("%s (+%d)", culprit, len(sp.SuspectedAddons)-1)
					}
				}
				zone := sp.Zone
				if zone == "" {
					zone = "-"
				}
				combat := "No"
				if sp.InCombat {
					combat = "Yes"
				}
				rows = append(rows, []string{
					tStr,
					fmt.Sprintf("%.1f", sp.FrameMs),
					fmt.Sprintf("%.1f", sp.AttributedMs),
					zone,
					combat,
					culprit,
					trigger,
				})
			}
			if err := Print(spikes, headers, rows); err != nil {
				PrintError(err)
			}

		case "trends":
			trends := perf.Trends
			if limit > 0 && len(trends) > limit {
				trends = trends[len(trends)-limit:]
			}
			if len(trends) == 0 {
				fmt.Fprintln(OutWriter, "No runtime trend buckets recorded.")
				return
			}
			headers := []string{"TIME (UTC)", "AVG (MS)", "MAX (MS)", "SPIKES", "FRAMES", "MEMORY (MB)", "TOP ADDON"}
			var rows [][]string
			for _, tp := range trends {
				tStr := time.Unix(tp.Timestamp, 0).UTC().Format("2006-01-02 15:04:05")
				topAddon := "-"
				if len(tp.TopAddons) > 0 {
					topAddon = tp.TopAddons[0].Addon
				}
				rows = append(rows, []string{
					tStr,
					fmt.Sprintf("%.1f", tp.AvgFrameMs),
					fmt.Sprintf("%.1f", tp.MaxFrameMs),
					fmt.Sprintf("%d", tp.SpikeCount),
					fmt.Sprintf("%d", tp.FrameCount),
					fmt.Sprintf("%.1f", tp.MemoryKb/1024.0),
					topAddon,
				})
			}
			if err := Print(trends, headers, rows); err != nil {
				PrintError(err)
			}

		default:
			PrintError(fmt.Errorf("invalid view %q (expected 'summary', 'spikes', or 'trends')", view))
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
		case "runtime":
			if err := ctx.AddonManager.ClearRuntimePerformance(); err != nil {
				PrintError(err)
				return
			}
			fmt.Fprintln(OutWriter, "Runtime performance telemetry successfully cleared.")
		case "all", "":
			if err := ctx.AddonManager.ClearErrorLogs(); err != nil {
				PrintError(err)
				return
			}
			if err := ctx.AddonManager.ClearHookCollisions(); err != nil {
				PrintError(err)
				return
			}
			if err := ctx.AddonManager.ClearRuntimePerformance(); err != nil {
				PrintError(err)
				return
			}
			fmt.Fprintln(OutWriter, "All diagnostics telemetry history successfully cleared.")
		default:
			PrintError(fmt.Errorf("invalid type %q (expected 'errors', 'hooks', 'runtime', or 'all')", targetType))
		}
	},
}

func init() {
	diagnosticsErrorsCmd.Flags().String("sort", "date", "Sort criteria: 'date' or 'count'")
	diagnosticsErrorsCmd.Flags().String("order", "desc", "Sort order: 'desc' or 'asc'")

	diagnosticsRuntimeCmd.Flags().String("view", "summary", "Runtime telemetry view: 'summary', 'spikes', or 'trends'")
	diagnosticsRuntimeCmd.Flags().String("addon", "", "Filter runtime output by addon name")
	diagnosticsRuntimeCmd.Flags().String("event", "", "Filter frame spikes by triggering ESO event name")
	diagnosticsRuntimeCmd.Flags().Float64("min-ms", 0, "Minimum frame spike duration in milliseconds")
	diagnosticsRuntimeCmd.Flags().String("sort", "", "Sort order ('spikes', 'total', 'worst', or 'newest')")
	diagnosticsRuntimeCmd.Flags().Int("limit", 50, "Maximum number of rows to display")

	diagnosticsExportCmd.Flags().StringP("format", "F", "markdown", "Export format: 'markdown' or 'json'")
	diagnosticsExportCmd.Flags().StringP("file", "f", "", "File path to save the diagnostic report")

	diagnosticsClearCmd.Flags().StringP("type", "t", "all", "Telemetry to clear: 'errors', 'hooks', 'runtime', or 'all'")

	diagnosticsCmd.AddCommand(diagnosticsLoadCmd)
	diagnosticsCmd.AddCommand(diagnosticsRuntimeCmd)
	diagnosticsCmd.AddCommand(diagnosticsErrorsCmd)
	diagnosticsCmd.AddCommand(diagnosticsHooksCmd)
	diagnosticsCmd.AddCommand(diagnosticsExportCmd)
	diagnosticsCmd.AddCommand(diagnosticsClearCmd)

	rootCmd.AddCommand(diagnosticsCmd)
}
