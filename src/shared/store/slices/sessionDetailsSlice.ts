import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { CPUStats } from '@/types/domain/system';
import { UNLIMITED_MAX_POINTS } from '@/utils/charts/duration';

const trimSystemStatsHistory = (history: CPUStats[]) => {
  const overflow = history.length - UNLIMITED_MAX_POINTS;
  if (overflow > 0) history.splice(0, overflow);
};

export interface SessionDetailsState {
  commandLine: string | null;
  systemStats: CPUStats | null;
  systemStatsHistory: CPUStats[];
}

const initialState: SessionDetailsState = {
  commandLine: null,
  systemStats: null,
  systemStatsHistory: [],
};

const sessionDetailsSlice = createSlice({
  name: 'sessionDetails',
  initialState,
  reducers: {
    setCommandLine(state, action: PayloadAction<string | null>) {
      state.commandLine = action.payload;
    },
    setSystemStats(state, action: PayloadAction<CPUStats>) {
      state.systemStats = action.payload;
      state.systemStatsHistory.push(action.payload);
      trimSystemStatsHistory(state.systemStatsHistory);
    },
    resetSystemStatsHistory(state) {
      state.systemStatsHistory = [];
    },
    hydrateSessionDetails(
      state,
      action: PayloadAction<{
        commandLine?: string | null;
        systemStats?: CPUStats;
      }>,
    ) {
      const { commandLine, systemStats } = action.payload;
      if (commandLine !== undefined) state.commandLine = commandLine;
      if (systemStats !== undefined) state.systemStats = systemStats;
    },
    /** Appends CPU samples to the bounded history (seek flush) and sets the current CPU stats to the last one, if any. */
    bulkAddSystemStats(state, action: PayloadAction<CPUStats[]>) {
      state.systemStatsHistory.push(...action.payload);
      trimSystemStatsHistory(state.systemStatsHistory);
      const last = action.payload[action.payload.length - 1];
      if (last) state.systemStats = last;
    },
    clearSessionDetails() {
      return initialState;
    },
  },
});

export const {
  setCommandLine,
  setSystemStats,
  bulkAddSystemStats,
  resetSystemStatsHistory,
  hydrateSessionDetails,
  clearSessionDetails,
} = sessionDetailsSlice.actions;

export default sessionDetailsSlice.reducer;
