package manager

import (
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"gitlab.com/bherville/mundus/libs/core/domain"
	"gitlab.com/bherville/mundus/libs/core/esoparse"
)

func (m *AddonManager) resolveSavedVariablesPath() (string, error) {
	cfg, err := m.storer.GetConfig()
	if err != nil {
		return "", err
	}
	svPath := cfg.SavedVariablesPath
	if svPath == "" && cfg.AddonPath != "" {
		svPath = filepath.Join(filepath.Dir(cfg.AddonPath), "SavedVariables")
	}
	if svPath == "" {
		return "", fmt.Errorf("saved variables path not configured")
	}
	return svPath, nil
}

func mapParsedRuntimeToDomain(parsed *esoparse.ProfilerRuntimeData) *domain.RuntimePerformanceData {
	if parsed == nil {
		return &domain.RuntimePerformanceData{
			Settings: domain.RuntimeProfilerSettings{
				SpikeThresholdMs: 50,
				MaxStoredSpikes:  200,
				TrendIntervalSec: 60,
			},
		}
	}

	out := &domain.RuntimePerformanceData{
		Settings: domain.RuntimeProfilerSettings{
			Continuous:       parsed.Settings.Continuous,
			SpikeThresholdMs: parsed.Settings.SpikeThresholdMs,
			MaxStoredSpikes:  parsed.Settings.MaxStoredSpikes,
			TrendIntervalSec: parsed.Settings.TrendIntervalSec,
		},
		LastUpdated: parsed.LastUpdated,
	}

	// Sessions (newest first)
	var totalSessionFrames int64
	var weightedFrameSum float64
	for _, s := range parsed.Sessions {
		out.Sessions = append(out.Sessions, domain.RuntimeSessionInfo{
			Mode:             s.Mode,
			StartedAt:        s.StartedAt,
			EndedAt:          s.EndedAt,
			SpikeThresholdMs: s.SpikeThresholdMs,
			TotalFrames:      s.TotalFrames,
			SpikeFrames:      s.SpikeFrames,
			AvgFrameMs:       s.AvgFrameMs,
			MaxFrameMs:       s.MaxFrameMs,
		})
		if s.TotalFrames > 0 {
			totalSessionFrames += s.TotalFrames
			weightedFrameSum += s.AvgFrameMs * float64(s.TotalFrames)
		}
	}
	sort.Slice(out.Sessions, func(i, j int) bool {
		return out.Sessions[i].StartedAt > out.Sessions[j].StartedAt
	})

	// Addon Summaries (sorted by SpikeCount desc, TotalMs desc, Addon asc)
	for _, a := range parsed.Addons {
		var avgMs float64
		if a.CallCount > 0 {
			avgMs = a.TotalMs / float64(a.CallCount)
		}

		var events []domain.RuntimeEventMetric
		for _, ev := range a.Events {
			var evAvg float64
			if ev.CallCount > 0 {
				evAvg = ev.TotalMs / float64(ev.CallCount)
			}
			events = append(events, domain.RuntimeEventMetric{
				EventName:  ev.EventName,
				SourceType: ev.SourceType,
				TotalMs:    ev.TotalMs,
				CallCount:  ev.CallCount,
				AvgMs:      evAvg,
				MaxMs:      ev.MaxMs,
				SpikeCount: ev.SpikeCount,
			})
		}
		sort.Slice(events, func(i, j int) bool {
			if events[i].SpikeCount != events[j].SpikeCount {
				return events[i].SpikeCount > events[j].SpikeCount
			}
			if events[i].TotalMs != events[j].TotalMs {
				return events[i].TotalMs > events[j].TotalMs
			}
			return events[i].EventName < events[j].EventName
		})

		topEvent := ""
		if len(events) > 0 {
			topEvent = events[0].EventName
		}

		out.AddonSummaries = append(out.AddonSummaries, domain.RuntimeAddonSummary{
			Addon:      a.Addon,
			TotalMs:    a.TotalMs,
			CallCount:  a.CallCount,
			AvgMs:      avgMs,
			MaxMs:      a.MaxMs,
			SpikeCount: a.SpikeCount,
			LastSeenAt: a.LastSeenAt,
			TopEvent:   topEvent,
			Events:     events,
		})
	}
	sort.Slice(out.AddonSummaries, func(i, j int) bool {
		if out.AddonSummaries[i].SpikeCount != out.AddonSummaries[j].SpikeCount {
			return out.AddonSummaries[i].SpikeCount > out.AddonSummaries[j].SpikeCount
		}
		if out.AddonSummaries[i].TotalMs != out.AddonSummaries[j].TotalMs {
			return out.AddonSummaries[i].TotalMs > out.AddonSummaries[j].TotalMs
		}
		return out.AddonSummaries[i].Addon < out.AddonSummaries[j].Addon
	})

	if len(out.AddonSummaries) > 0 {
		out.TopCulpritAddon = out.AddonSummaries[0].Addon
	}

	// Spikes (newest first)
	for _, sp := range parsed.Spikes {
		var contribs []domain.RuntimeSpikeContributor
		for _, c := range sp.Contributors {
			contribs = append(contribs, domain.RuntimeSpikeContributor{
				Addon:      c.Addon,
				SourceType: c.SourceType,
				EventName:  c.EventName,
				DurationMs: c.DurationMs,
				Calls:      c.Calls,
			})
		}
		sort.Slice(contribs, func(i, j int) bool {
			if contribs[i].DurationMs != contribs[j].DurationMs {
				return contribs[i].DurationMs > contribs[j].DurationMs
			}
			return contribs[i].Calls > contribs[j].Calls
		})
		if sp.FrameMs > out.WorstSpikeMs {
			out.WorstSpikeMs = sp.FrameMs
		}

		out.Spikes = append(out.Spikes, domain.RuntimeSpike{
			Timestamp:      sp.Timestamp,
			GameTimeMs:     sp.GameTimeMs,
			FrameMs:        sp.FrameMs,
			AttributedMs:   sp.AttributedMs,
			UnattributedMs: sp.UnattributedMs,
			GCDeltaKb:      sp.GCDeltaKb,
			MemoryKb:       sp.MemoryKb,
			Zone:           sp.Zone,
			InCombat:       sp.InCombat,
			Contributors:   contribs,
		})
	}
	sort.Slice(out.Spikes, func(i, j int) bool {
		if out.Spikes[i].Timestamp != out.Spikes[j].Timestamp {
			return out.Spikes[i].Timestamp > out.Spikes[j].Timestamp
		}
		return out.Spikes[i].GameTimeMs > out.Spikes[j].GameTimeMs
	})
	out.TotalSpikes = len(out.Spikes)

	// Trends (chronological)
	var trendFrameSum int
	var trendWeightedMs float64
	for _, tp := range parsed.Trends {
		var topAddons []domain.RuntimeTrendAddonSample
		for _, ta := range tp.TopAddons {
			topAddons = append(topAddons, domain.RuntimeTrendAddonSample{
				Addon:      ta.Addon,
				TotalMs:    ta.TotalMs,
				SpikeCount: ta.SpikeCount,
			})
		}
		out.Trends = append(out.Trends, domain.RuntimeTrendPoint{
			Timestamp:  tp.Timestamp,
			AvgFrameMs: tp.AvgFrameMs,
			MaxFrameMs: tp.MaxFrameMs,
			SpikeCount: tp.SpikeCount,
			FrameCount: tp.FrameCount,
			MemoryKb:   tp.MemoryKb,
			TopAddons:  topAddons,
		})
		if tp.FrameCount > 0 {
			trendFrameSum += tp.FrameCount
			trendWeightedMs += tp.AvgFrameMs * float64(tp.FrameCount)
		}
	}
	sort.Slice(out.Trends, func(i, j int) bool {
		return out.Trends[i].Timestamp < out.Trends[j].Timestamp
	})

	if totalSessionFrames > 0 {
		out.AvgFrameMs = weightedFrameSum / float64(totalSessionFrames)
	} else if trendFrameSum > 0 {
		out.AvgFrameMs = trendWeightedMs / float64(trendFrameSum)
	}

	return out
}

// GetRuntimePerformance parses !MundusProfiler.lua and returns aggregated runtime performance telemetry.
func (m *AddonManager) GetRuntimePerformance() (*domain.RuntimePerformanceData, error) {
	svPath, err := m.resolveSavedVariablesPath()
	if err != nil {
		return nil, err
	}
	parsed, err := esoparse.ParseProfilerRuntimeSavedVars(svPath)
	if err != nil {
		return nil, err
	}
	return mapParsedRuntimeToDomain(parsed), nil
}

// ClearRuntimePerformance clears recorded runtime spikes, addon aggregates, trends, and sessions
// inside !MundusProfiler.lua while preserving startup load durations and user settings.
func (m *AddonManager) ClearRuntimePerformance() error {
	svPath, err := m.resolveSavedVariablesPath()
	if err != nil {
		return err
	}

	filePath := filepath.Join(svPath, "!MundusProfiler.lua")
	if _, err := os.Stat(filePath); os.IsNotExist(err) {
		return nil
	}

	loadTimes, _ := esoparse.ParseProfilerSavedVars(svPath)
	runtimeData, _ := esoparse.ParseProfilerRuntimeSavedVars(svPath)

	settings := domain.RuntimeProfilerSettings{
		Continuous:       false,
		SpikeThresholdMs: 50,
		MaxStoredSpikes:  200,
		TrendIntervalSec: 60,
	}
	if runtimeData != nil {
		settings = domain.RuntimeProfilerSettings{
			Continuous:       runtimeData.Settings.Continuous,
			SpikeThresholdMs: runtimeData.Settings.SpikeThresholdMs,
			MaxStoredSpikes:  runtimeData.Settings.MaxStoredSpikes,
			TrendIntervalSec: runtimeData.Settings.TrendIntervalSec,
		}
	}
	if settings.SpikeThresholdMs <= 0 {
		settings.SpikeThresholdMs = 50
	}
	if settings.MaxStoredSpikes <= 0 {
		settings.MaxStoredSpikes = 200
	}
	if settings.TrendIntervalSec <= 0 {
		settings.TrendIntervalSec = 60
	}

	var sb strings.Builder
	sb.WriteString("MundusProfiler_SavedVars =\n{\n")
	if len(loadTimes) > 0 {
		keys := make([]string, 0, len(loadTimes))
		for k := range loadTimes {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		sb.WriteString("    [\"LastLoadTimes\"] = \n    {\n")
		for _, k := range keys {
			sb.WriteString(fmt.Sprintf("        [%q] = %d,\n", k, loadTimes[k]))
		}
		sb.WriteString("    },\n")
	}
	sb.WriteString("    [\"Runtime\"] = \n    {\n")
	sb.WriteString("        [\"Settings\"] = \n        {\n")
	sb.WriteString(fmt.Sprintf("            [\"continuous\"] = %t,\n", settings.Continuous))
	sb.WriteString(fmt.Sprintf("            [\"spikeThresholdMs\"] = %d,\n", settings.SpikeThresholdMs))
	sb.WriteString(fmt.Sprintf("            [\"maxStoredSpikes\"] = %d,\n", settings.MaxStoredSpikes))
	sb.WriteString(fmt.Sprintf("            [\"trendIntervalSec\"] = %d,\n", settings.TrendIntervalSec))
	sb.WriteString("        },\n")
	sb.WriteString("        [\"Addons\"] = {},\n")
	sb.WriteString("        [\"Spikes\"] = {},\n")
	sb.WriteString("        [\"Trends\"] = {},\n")
	sb.WriteString("        [\"Sessions\"] = {},\n")
	sb.WriteString("        [\"LastUpdated\"] = 0,\n")
	sb.WriteString("    },\n")
	sb.WriteString("}\n")

	return os.WriteFile(filePath, []byte(sb.String()), 0644)
}
