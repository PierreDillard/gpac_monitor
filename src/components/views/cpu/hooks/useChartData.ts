import { useMemo } from 'react';
import type { CPUStats } from '@/types/domain/system';
import type { CpuMemoryDataPoint } from '@/utils/charts/cpuMemory';

export const useChartData = (
  systemStatsHistory: CPUStats[],
  maxPoints: number | null,
): CpuMemoryDataPoint[] =>
  useMemo(() => {
    const visibleStats =
      maxPoints === null
        ? systemStatsHistory
        : systemStatsHistory.slice(-maxPoints);
    return visibleStats.map((stats) => ({
      timestamp: stats.timestamp / 1000,
      sessionTimeUs: stats.sessionTimeUs,
      cpu_percent: stats.process_cpu_usage,
      memory_mb: stats.process_memory / (1024 * 1024),
    }));
  }, [systemStatsHistory, maxPoints]);
