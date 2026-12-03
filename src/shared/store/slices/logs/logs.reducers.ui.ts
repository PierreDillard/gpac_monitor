import { PayloadAction } from '@reduxjs/toolkit';
import type { LogId } from '@/types/domain/gpac/log-types';
import { LogsState, LogsUIFilter } from './logs.types';

export const uiReducers = {
  /** Track WebSocket logs subscription status */
  setSubscriptionStatus: (state: LogsState, action: PayloadAction<boolean>) => {
    state.isSubscribed = action.payload;
  },

  /** Set the currently highlighted log (for visual tracking across filters) */
  setHighlightedLog: (
    state: LogsState,
    action: PayloadAction<LogId | null>,
  ) => {
    state.highlightedLogId = action.payload;
  },

  /** Sets the display-only filter (levels, filter keys; no backend change) and switches the view to global-filter mode. */
  setUIFilter: (state: LogsState, action: PayloadAction<LogsUIFilter>) => {
    state.uiFilter = action.payload;
    state.viewMode = 'globalFilter'; // Switch to global filter mode
  },

  /** Clears the display-only filter and returns the view to per-tool mode. */
  clearUIFilter: (state: LogsState) => {
    state.uiFilter = null;
    state.viewMode = 'perTool'; // Return to per-tool mode
  },

  /** Toggles between relative and absolute timestamps; entries without an absolute timestamp stay relative. */
  toggleTimestampMode: (state: LogsState) => {
    state.timestampMode =
      state.timestampMode === 'relative' ? 'absolute' : 'relative';
  },
};
