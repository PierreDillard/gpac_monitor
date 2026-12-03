import { createSelector } from '@reduxjs/toolkit';
import { shallowEqual } from 'react-redux';
import { RootState } from '../../types';
import { TimeFraction } from '../../../../types/domain/gpac/model';

// Helper to compare TimeFraction values
const timeFractionChanged = (
  curr: TimeFraction | null | undefined,
  prev: TimeFraction | null | undefined,
): boolean => {
  if (!curr || !prev) return false;
  return curr.num !== prev.num || curr.den !== prev.den;
};

// Base selector
export const selectSessionStatsState = (state: RootState) => state.sessionStats;

export const selectFilterPids = (state: RootState, filterIdx: string) =>
  state.sessionStats.pidsByFilter[filterIdx];

export const selectSessionStartUs = (state: RootState): number | null =>
  state.sessionStats.sessionStartUs;

export const selectMetricDefinitions = (state: RootState) =>
  state.sessionStats.metricDefinitions;

export const selectSessionStats = createSelector(
  [selectSessionStatsState],
  (sessionStatsState) => sessionStatsState.sessionStats,
);

export const selectPreviousSessionStats = createSelector(
  [selectSessionStatsState],
  (sessionStatsState) => sessionStatsState.previousSessionStats,
);

export const selectLastUpdateUs = (state: RootState): number | null =>
  state.sessionStats.lastUpdateUs;

/**
 * Flags a filter as stalled when none of `last_ts_sent`, `pck_sent`/`pck_done` or
 * `bytes_sent`/`bytes_done` changed since the previous session stats snapshot.
 * Never stalled without a previous snapshot, or at EOS (`is_eos` or `EOS` in its status).
 */
export const selectStalledFilters = createSelector(
  [selectSessionStats, selectPreviousSessionStats],
  (current, previous): Record<string, boolean> => {
    const stalled: Record<string, boolean> = {};

    Object.keys(current).forEach((id) => {
      const curr = current[id];
      const prev = previous[id];

      // If filter is EOS (from PIDs or GPAC status), it's not stalled
      if (!prev || curr.is_eos || curr.status?.includes('EOS')) {
        stalled[id] = false;
        return;
      }

      // Check timestamp progression
      const timestampProgress =
        curr.last_ts_sent &&
        prev.last_ts_sent &&
        timeFractionChanged(curr.last_ts_sent, prev.last_ts_sent);

      // Check packet activity (sent OR done)
      const packetActivity =
        (typeof curr.pck_sent === 'number' &&
          typeof prev.pck_sent === 'number' &&
          curr.pck_sent !== prev.pck_sent) ||
        (typeof curr.pck_done === 'number' &&
          typeof prev.pck_done === 'number' &&
          curr.pck_done !== prev.pck_done);

      // Check bytes activity (sent OR done)
      const bytesActivity =
        (typeof curr.bytes_sent === 'number' &&
          typeof prev.bytes_sent === 'number' &&
          curr.bytes_sent !== prev.bytes_sent) ||
        (typeof curr.bytes_done === 'number' &&
          typeof prev.bytes_done === 'number' &&
          curr.bytes_done !== prev.bytes_done);

      // Filter is active if ANY metric shows progress
      const hasActivity = timestampProgress || packetActivity || bytesActivity;
      stalled[id] = !hasActivity;
    });

    return stalled;
  },
  {
    memoizeOptions: {
      resultEqualityCheck: shallowEqual,
    },
  },
);
