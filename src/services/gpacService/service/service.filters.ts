import { GpacServiceState } from './service.types';
import { PidProperty } from '@/types';

export const filterMethods = {
  /**
   * Subscribe to filter arguments updates
   */
  async subscribeToFilterArgs(
    state: GpacServiceState,
    idx: number,
  ): Promise<void> {
    return state.messageHandler
      .getFilterArgsHandler()
      .subscribeToFilterArgs(idx);
  },

  /**
   * Update filter argument value
   */
  async updateFilterArg(
    state: GpacServiceState,
    idx: number,
    name: string,
    argName: string,
    newValue: string | number | boolean | null,
    isLoaded: () => boolean,
  ): Promise<void> {
    if (!isLoaded()) {
      throw new Error('Service not loaded');
    }

    return state.messageHandler
      .getFilterArgsHandler()
      .updateFilterArg(idx, name, argName, newValue);
  },

  /**
   * Get PID properties for a specific filter input PID
   */
  async getPidProps(
    state: GpacServiceState,
    filterIdx: number | undefined,
    ipidIdx: number | undefined,
    isLoaded: () => boolean,
  ): Promise<PidProperty[]> {
    if (!isLoaded()) {
      throw new Error('Service not loaded');
    }
    if (typeof filterIdx !== 'number' || typeof ipidIdx !== 'number') {
      throw new Error('filterIdx and ipidIdx must be numbers');
    }
    const pidPropsMap = await state.messageHandler
      .getPidPropsHandler()
      .fetchIpidProps(filterIdx, ipidIdx);
    return Object.values(pidPropsMap);
  },

  /**
   * Get GPAC command line
   */
  async getCommandLine(
    state: GpacServiceState,
    isLoaded: () => boolean,
  ): Promise<string | null> {
    if (!isLoaded()) {
      throw new Error('Service not loaded');
    }
    return state.messageHandler.getCommandLineHandler().fetch();
  },

  /**
   * Get filter args handler (for direct access)
   */
  getFilterArgsHandler(state: GpacServiceState) {
    return state.messageHandler.getFilterArgsHandler();
  },

  /**
   * Get filter subscriptions store
   */
  getFilterSubscriptions(state: GpacServiceState) {
    return state.filterSubscriptionsStore;
  },
};
