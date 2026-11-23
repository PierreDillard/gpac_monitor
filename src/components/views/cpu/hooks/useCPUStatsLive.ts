import { useEffect, useRef } from 'react';
import { gpacService } from '@/services/gpacService';
import { SubscriptionType } from '@/types/communication/subscription';
import { useServiceReady } from '@/shared/hooks/connection/useServiceReady';

export function useCPUStatsLive(enabled: boolean, interval: number): void {
  const { isReady } = useServiceReady({ enabled });
  const unsubscribeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!enabled || !isReady) return;

    let isMounted = true;

    const setup = async () => {
      try {
        const unsub = await gpacService.subscribe(
          { type: SubscriptionType.CPU_STATS, interval },
          () => {},
        );
        if (isMounted) {
          unsubscribeRef.current = unsub;
        } else {
          unsub();
        }
      } catch (error) {
        console.error('[useCPUStatsLive] Subscription failed:', error);
      }
    };

    setup();

    return () => {
      isMounted = false;
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
    };
  }, [enabled, isReady, interval]);
}
