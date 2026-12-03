import { GpacServiceState } from './service.types';
import {
  SubscriptionConfig,
  SubscriptionType,
} from '@/types/communication/subscription';
import { GpacLogConfig } from '@/types/domain/gpac/log-types';

export const subscriptionMethods = {
  /**
   * Get log handler (for direct access)
   */
  getLogs(state: GpacServiceState) {
    return state.messageHandler.getLogHandler();
  },

  /**
   * Subscribe to session stats, filter stats, CPU stats or logs; FILTER_STATS requires `filterIdx`.
   * Returns an unsubscribe function, which is a no-op for LOGS.
   */
  async subscribe(
    state: GpacServiceState,
    config: SubscriptionConfig,
    isLoaded: () => boolean,
  ): Promise<() => void> {
    if (!isLoaded()) {
      throw new Error('Service not loaded');
    }

    switch (config.type) {
      case SubscriptionType.SESSION_STATS:
        return state.messageHandler
          .getSessionStatsHandler()
          .subscribeToSessionStats(() => {});

      case SubscriptionType.FILTER_STATS: {
        if (config.filterIdx === undefined) {
          throw new Error(
            'filterIdx is required for FILTER_STATS subscription',
          );
        }
        const filterIdx = config.filterIdx;
        state.filterSubscriptionsStore.addFilter(filterIdx);
        const unsubscribeFromFilterStats = state.messageHandler
          .getFilterStatsHandler()
          .subscribeToFilterStatsUpdates(filterIdx, () => {});
        return () => {
          state.filterSubscriptionsStore.removeFilter(filterIdx);
          unsubscribeFromFilterStats();
        };
      }

      case SubscriptionType.CPU_STATS:
        return state.messageHandler
          .getCPUStatsHandler()
          .subscribeToCPUStatsUpdates(() => {});

      case SubscriptionType.LOGS:
        // Unlike other types, logs stay subscribed for the whole connection:
        // the critical log count needs every log, so there is no unsubscribe.
        state.messageHandler
          .getLogHandler()
          .subscribeToLogs(config.logLevel as GpacLogConfig)
          .catch(() => {});
        return () => {};

      default:
        throw new Error(`Unsupported subscription type: ${config.type}`);
    }
  },
};
