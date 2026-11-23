import { useMemo } from 'react';
import type { CPUStats } from '@/types/domain/system';
import type { CpuMemoryDataPoint } from '@/utils/charts/cpuMemory';

export const useChartData = (
  systemStatsHistory: CPUStats[],
  windowDurationMs: number,
): CpuMemoryDataPoint[] =>
  useMemo(() => {
    const lastStats = systemStatsHistory[systemStatsHistory.length - 1];
    const cutoffUs = lastStats
      ? lastStats.timestamp - windowDurationMs * 1000
      : 0;
    const visibleStats = systemStatsHistory.filter(
      (stats) => stats.timestamp >= cutoffUs,
    );
    return visibleStats.map((stats) => ({
      timestamp: stats.timestamp / 1000,
      sessionTimeUs: stats.sessionTimeUs,
      cpu_percent: stats.process_cpu_usage,
      memory_mb: stats.process_memory / (1024 * 1024),
    }));
  }, [systemStatsHistory, windowDurationMs]);
