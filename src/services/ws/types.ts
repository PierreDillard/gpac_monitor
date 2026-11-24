import {
  GpacLogEntry,
  LogManagerStatus,
  GpacLogConfig,
} from '@/types/domain/gpac/log-types';
import type {
  GraphFilterData,
  MonitoredFilterStats,
} from '@/types/domain/gpac/model';
import type { SessionFilterStatistics } from '@/types/domain/gpac/filter-stats';
import type { CPUStats } from '@/types/domain/system';
import type { FilterArgument } from '@/types/domain/gpac/gpac_args';
import type { PidPropsMap } from '@/types/domain/gpac/pid_props';
import type { MonitorIntervals } from '@/shared/store/slices/monitorConfigSlice';

// --- Incoming message types ---

export interface FiltersMessage {
  message: 'filters';
  graph_v?: number;
  filters: GraphFilterData[];
}

export interface UpdateMessage {
  message: 'update';
  filters: GraphFilterData[];
}

export interface DetailsMessage {
  message: 'details';
  filter: {
    idx: number;
    gpac_args?: FilterArgument[];
    [key: string]: unknown;
  };
}

export interface SessionStatsMessage {
  message: 'session_stats';
  stats: SessionFilterStatistics[];
  ts_us?: number;
  all_packets_done?: boolean;
}

export interface SessionMetricsMessage {
  message: 'session_metrics';
  data: string;
}

export interface CpuStatsMessage {
  message: 'cpu_stats';
  stats: CPUStats;
}

export interface FilterStatsMessage extends MonitoredFilterStats {
  message: 'filter_stats';
  ts_us?: number;
}

export interface IpidPropsResponseMessage {
  message: 'ipid_props_response';
  filterIdx: number;
  ipidIdx: number;
  properties: PidPropsMap & { error?: string };
}

export interface CommandLineResponseMessage {
  message: 'command_line_response';
  commandLine: string | null;
}

export interface SessionEndMessage {
  message: 'session_end';
}

export interface LogRetentionConfig {
  maxHistorySize: number;
  maxHistorySizeVerbose: number;
  keepRatio: {
    error: number;
    warning: number;
    info: number;
    debug: number;
  };
}

export interface MonitorConfigMessage {
  message: 'monitor_config';
  intervals: MonitorIntervals;
  logRetention?: LogRetentionConfig;
  ws_protocol_version?: number;
  gpac_version?: string | null;
}

export interface NotificationMessage {
  message: 'notification';
  type: string;
  description?: string;
}

export interface FilterPidReconfiguredMessage {
  message: 'filter_pid_reconfigured';
  indexes: number[];
}

export interface FilterArgUpdatedMessage {
  message: 'filter_arg_updated';
  indexes: number[];
}

export interface LogBatchResponse {
  message: 'log_batch';
  logs: GpacLogEntry[];
}

export interface LogHistoryResponse {
  message: 'log_history';
  logs: GpacLogEntry[];
}

export interface LogStatusResponse {
  message: 'log_status';
  status: LogManagerStatus;
}

export interface LogConfigChangedResponse {
  message: 'log_config_changed';
  logLevel: GpacLogConfig;
}

// Binary preview frame, 24-byte little-endian header then the packet payload:
// @0 'PVWC' | @4 previewId u32 | @8 pidIdx u32 | @12 flags u32 | @16 CTS µs f64 | @24 payload.
// flags: bit 0 = key (SAP 1-3); bit 1 = server sends keyframes only (faster than real time).
// Payload = packet bytes as GPAC outputs them (avcC, Annex B or AV1 OBUs); first frame is a key.
// Written by server/JSClient/Preview/createCompressedPreviewSink.js; reference: fixtures/pvwc_frame.json.
export const PVWC_MAGIC = 'PVWC';
export const PVWC_HEADER_SIZE = 24;
export const PVWC_FLAG_KEYFRAME = 1;
export const PVWC_FLAG_KEYFRAMES_ONLY = 2;

export interface PreviewErrorMessage {
  message: 'preview_error';
  previewId: number;
  error: string;
}

export interface PreviewStoppedMessage {
  message: 'preview_stopped';
  previewId: number;
}

export type IncomingWsMessage =
  | FiltersMessage
  | UpdateMessage
  | DetailsMessage
  | SessionStatsMessage
  | SessionMetricsMessage
  | CpuStatsMessage
  | FilterStatsMessage
  | LogBatchResponse
  | LogHistoryResponse
  | LogStatusResponse
  | LogConfigChangedResponse
  | IpidPropsResponseMessage
  | CommandLineResponseMessage
  | SessionEndMessage
  | NotificationMessage
  | FilterPidReconfiguredMessage
  | FilterArgUpdatedMessage
  | PreviewErrorMessage
  | PreviewStoppedMessage
  | MonitorConfigMessage;
