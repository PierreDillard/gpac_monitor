import { GpacServiceState } from './service.types';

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
