import { useDataMode } from '@/shared/hooks/data/useDataMode';
import { useCPUStatsHistory } from './useCPUStatsHistory';
import { useCPUStatsLive } from './useCPUStatsLive';
import type { CPUStatsResult } from './useCPUStatsHistory';

export function useCPUStats(enabled: boolean): CPUStatsResult {
  const { isHistory } = useDataMode();

  useCPUStatsLive(!isHistory && enabled);

  return useCPUStatsHistory();
}
