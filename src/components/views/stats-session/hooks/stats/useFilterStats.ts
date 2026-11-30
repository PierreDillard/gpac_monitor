import { useDataMode } from '@/shared/hooks/data/useDataMode';
import { useFilterStatsHistory } from './useFilterStatsHistory';
import { useFilterStatsLive } from './useFilterStatsLive';
import type { FilterStatsResult } from './types';

export function useFilterStats(
  filterId: number | undefined,
  enabled = true,
): FilterStatsResult {
  const { isHistory } = useDataMode();

  const history = useFilterStatsHistory(filterId);
  const live = useFilterStatsLive(filterId, !isHistory && enabled);

  return isHistory ? history : live;
}
