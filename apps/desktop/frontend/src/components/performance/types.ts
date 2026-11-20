export interface RuntimeProfilerSettings {
  continuous: boolean;
  spike_threshold_ms: number;
  max_stored_spikes: number;
  trend_interval_sec: number;
}

export interface RuntimeSessionInfo {
  mode: string;
  started_at: number;
  ended_at: number;
  spike_threshold_ms: number;
  total_frames: number;
  spike_frames: number;
  avg_frame_ms: number;
  max_frame_ms: number;
}

export interface RuntimeEventMetric {
  event_name: string;
  source_type: string;
  total_ms: number;
  call_count: number;
  avg_ms: number;
  max_ms: number;
  spike_count: number;
}

export interface RuntimeAddonSummary {
  addon: string;
  total_ms: number;
  call_count: number;
  avg_ms: number;
  max_ms: number;
  spike_count: number;
  last_seen_at: number;
  top_event?: string;
  events?: RuntimeEventMetric[];
}

export interface RuntimeSpikeContributor {
  addon: string;
  source_type: string;
  event_name: string;
  duration_ms: number;
  calls: number;
}

export interface RuntimeEventSuspect {
  addon: string;
  addon_folder: string;
  events: string[];
  match_count: number;
  sample_file?: string;
}

export interface RuntimeSpike {
  timestamp: number;
  game_time_ms: number;
  frame_ms: number;
  attributed_ms: number;
  unattributed_ms: number;
  gc_delta_kb: number;
  memory_kb: number;
  zone: string;
  in_combat: boolean;
  contributors?: RuntimeSpikeContributor[];
  suspected_addons?: RuntimeEventSuspect[];
}

export interface RuntimeTrendAddonSample {
  addon: string;
  total_ms: number;
  spike_count: number;
}

export interface RuntimeTrendPoint {
  timestamp: number;
  avg_frame_ms: number;
  max_frame_ms: number;
  spike_count: number;
  frame_count: number;
  memory_kb: number;
  top_addons?: RuntimeTrendAddonSample[];
}

export interface RuntimePerformanceData {
  settings: RuntimeProfilerSettings;
  sessions?: RuntimeSessionInfo[];
  addon_summaries?: RuntimeAddonSummary[];
  spikes?: RuntimeSpike[];
  trends?: RuntimeTrendPoint[];
  total_spikes: number;
  worst_spike_ms: number;
  avg_frame_ms: number;
  top_culprit_addon?: string;
  last_updated: number;
}
