import type { PIDproperties } from '../domain/gpac/filter-stats';
import type { ParsedFilterStatus } from '@/utils/metrics/filterStatusParser';

/**
 * Data structure specifically for Overview Tab
 */
export interface OverviewTabData {
  // Filter identification
  name: string;
  type: string;
  filterIdx: number;
  status: string;
  parsedStatus: ParsedFilterStatus;

  // Processing metrics
  tasks?: number;
  time: number;
  last_task_time?: number;

  // Packet metrics
  pck_done: number;
  pck_sent: number;
  pck_ifce_sent?: number;

  // Data metrics
  bytes_done: number;
  bytes_sent: number;

  // PID counts
  nb_ipid: number;
  nb_opid: number;

  // Error tracking
  errors?: number;
  current_errors?: number;
}

/**
 * PID data shown in the Input/Output tabs (same shape as `PIDproperties`).
 */
export type TabPIDData = PIDproperties;

/**
 * Data structure specifically for Network Tab
 */
export interface NetworkTabData {
  // Current network stats
  bytesSent: number;
  bytesReceived: number;
  packetsSent: number;
  packetsReceived: number;

  // Calculated throughput (for bandwidth charts)
  uploadThroughput?: number; // bytes/sec
  downloadThroughput?: number; // bytes/sec
}
