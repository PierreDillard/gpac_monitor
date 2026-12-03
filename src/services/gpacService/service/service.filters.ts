import { GpacServiceState } from './service.types';

export const filterMethods = {
  /**
   * Send an `update_arg` request for a filter argument; resolves once sent, not when GPAC applies it.
   * Rejects if the service is not loaded or the request cannot be sent.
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
