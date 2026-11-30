import { useDataMode } from '@/shared/hooks/data/useDataMode';
import { useSessionStatsHistory } from './useSessionStatsHistory';
import { useSessionStatsLive } from './useSessionStatsLive';
import type { SessionStatsResult } from './types';

export function useSessionStats(enabled = true): SessionStatsResult {
  const { isHistory } = useDataMode();

  const history = useSessionStatsHistory();
  const live = useSessionStatsLive(!isHistory && enabled);

  return isHistory ? history : live;
}
