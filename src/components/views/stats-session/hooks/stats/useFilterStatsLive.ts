import { useEffect, useState } from 'react';
import { gpacService } from '@/services/gpacService';
import { SubscriptionType } from '@/types/communication/subscription';
import { useAppSelector } from '@/shared/hooks/redux';
import { useServiceReady } from '@/shared/hooks/connection/useServiceReady';
import { selectLiveFilterStats } from '@/shared/store/selectors/monitoredFilter';
import { filterStatsEqual } from '../../utils/filterStatsEqual';
import type { MonitoredFilterStats } from '@/types/domain/gpac';
import type { FilterStatsResult } from './types';

export function useFilterStatsLive(
  filterId: number | undefined,
  enabled = true,
): FilterStatsResult {
  const { isReady } = useServiceReady({ enabled });
  const isActive = enabled && isReady && filterId !== undefined;
  const storedStats = useAppSelector<MonitoredFilterStats | null>(
    (state) =>
      filterId === undefined ? null : selectLiveFilterStats(state, filterId),
    filterStatsEqual,
  );
  const stats = isActive ? storedStats : null;
  const [subscribeFailed, setSubscribeFailed] = useState(false);

  useEffect(() => {
    if (!isActive) return;
    setSubscribeFailed(false);

    let unsubscribe: (() => void) | null = null;
    let isMounted = true;

    const setup = async () => {
      try {
        const unsub = await gpacService.subscribe(
          { type: SubscriptionType.FILTER_STATS, filterIdx: filterId },
          () => {},
        );
        if (isMounted) {
          unsubscribe = unsub;
        } else {
          unsub();
        }
      } catch (error) {
        console.error('[useFilterStatsLive] Subscription failed:', error);
        if (isMounted) setSubscribeFailed(true);
      }
    };

    setup();

    return () => {
      isMounted = false;
      unsubscribe?.();
    };
  }, [isActive, filterId]);

  return {
    stats,
    isLoading: isActive && !stats && !subscribeFailed,
    isSubscribed: !!stats,
  };
}
