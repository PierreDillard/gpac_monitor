import { useDataMode } from '@/shared/hooks/data/useDataMode';
import { useCPUStatsHistory } from './useCPUStatsHistory';
import { useCPUStatsLive } from './useCPUStatsLive';
import type { CPUStatsResult } from './useCPUStatsHistory';

export function useCPUStats(
  enabled: boolean,
  interval: number,
): CPUStatsResult {
  const { isHistory } = useDataMode();

  useCPUStatsLive(!isHistory && enabled, interval);

  return useCPUStatsHistory();
}
