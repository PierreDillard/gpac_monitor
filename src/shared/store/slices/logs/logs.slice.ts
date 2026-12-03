import { createSlice } from '@reduxjs/toolkit';
import { initialState } from './logs.initialState';
import { configReducers } from './logs.reducers.config';
import { buffersReducers } from './logs.reducers.buffers';
import { uiReducers } from './logs.reducers.ui';
import { filtersUpdated } from '@/shared/store/actions/globalActions';

// Re-export types for backward compatibility
export type {
  LogViewMode,
  LogsUIFilter,
  FilterAlerts,
  TimestampMode,
} from './logs.types';

const logsSlice = createSlice({
  name: 'logs',
  initialState,
  reducers: {
    ...configReducers,
    ...buffersReducers,
    ...uiReducers,
  },
  extraReducers: (builder) => {
    builder.addCase(filtersUpdated, (state, action) => {
      const validIdxs = action.payload.map((filter) => String(filter.idx));
      for (const key of Object.keys(state.alertsByFilterKey)) {
        if (!key.startsWith('t:') && !validIdxs.includes(key)) {
          delete state.alertsByFilterKey[key];
        }
      }
    });
  },
});

export const {
  setTool,
  setToolLevel,
  setDefaultAllLevel,
  toggleToolInVisibleFilter,
  clearVisibleToolsFilter,
  selectAllToolsInFilter,
  appendLogs,
  appendLogsForAllTools,
  clearLogs,
  setMaxEntriesPerTool,
  setSubscriptionStatus,
  restoreConfig,
  markConfigAsSent,
  setHighlightedLog,
  setUIFilter,
  clearUIFilter,
  toggleTimestampMode,
} = logsSlice.actions;

export default logsSlice.reducer;
