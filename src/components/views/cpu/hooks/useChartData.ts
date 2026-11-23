import { useMemo } from 'react';
import type { CPUStats } from '@/types/domain/system';
import type { CpuMemoryDataPoint } from '@/utils/charts/cpuMemory';
import { sliceToTimeWindow } from '@/utils/charts/duration';

export const useChartData = (
  systemStatsHistory: CPUStats[],
  windowDurationMs: number,
): CpuMemoryDataPoint[] =>
  useMemo(() => {
    const visibleStats = sliceToTimeWindow(
      systemStatsHistory,
      windowDurationMs,
      (stats) => stats.timestamp,
    );
    return visibleStats.map((stats) => ({
      timestamp: stats.timestamp / 1000,
      sessionTimeUs: stats.sessionTimeUs,
      cpu_percent: stats.process_cpu_usage,
      memory_mb: stats.process_memory / (1024 * 1024),
    }));
  }, [systemStatsHistory, windowDurationMs]);
