import { createSelector } from '@reduxjs/toolkit';
import { RootState } from '../index';
import {
  buildStatusMetricKey,
  type StatusMetricSample,
} from '@/components/views/stats-session/types/statusMetric';
import type { ParsedFilterStatus } from '@/utils/metrics/filterStatusParser';
import type { MonitoredFilterStats } from '@/types/domain/gpac';

/**
 * Base selector - get monitored filter state
 */
export const selectMonitoredFilterState = (state: RootState) =>
  state.monitoredFilter;

/**
 * Returns the filter's outband and inband network series (either may be empty),
 * or undefined until a first network point is stored for that filter.
 */
export const selectFilterNetworkChartData = createSelector(
  [
    selectMonitoredFilterState,
    (_state: RootState, filterId: string) => filterId,
  ],
  (monitoredFilterState, filterId) => {
    const filterData = monitoredFilterState.dataByFilter[filterId];

    // Return undefined if no data for this filter yet
    if (!filterData?.network) {
      return undefined;
    }

    return {
      outband: filterData.network.outband,
      inband: filterData.network.inband,
    };
  },
);

export const selectFilterLastTaskTimeData = createSelector(
  [
    selectMonitoredFilterState,
    (_state: RootState, filterId: string) => filterId,
  ],
  (monitoredFilterState, filterId) =>
    monitoredFilterState.dataByFilter[filterId]?.lastTaskTime ?? [],
);

export const selectSelectedPidTargets = createSelector(
  [selectMonitoredFilterState],
  (state) => state.selectedPidTargets,
);

export const selectPidColorIndexByKey = createSelector(
  [selectSelectedPidTargets],
  (targets) =>
    Object.fromEntries(
      targets.map((target, index) => [
        `${target.filterIdx}:${target.direction}:${target.pidIndex}`,
        index,
      ]),
    ) as Record<string, number>,
);

export const selectPIDSamplesForTarget = createSelector(
  [selectMonitoredFilterState, (_state: RootState, key: string) => key],
  (state, key) => state.pidSamples[key] ?? [],
);

export const selectAllSelectedPidSamples = createSelector(
  [selectMonitoredFilterState, selectSelectedPidTargets],
  (state, targets) =>
    targets.map((target) => ({
      target,
      pidHistory:
        state.pidSamples[
          `${target.filterIdx}:${target.direction}:${target.pidIndex}`
        ] ?? [],
    })),
);

export const selectSelectedPidTargetsByFilter = createSelector(
  [
    selectSelectedPidTargets,
    (_state: RootState, filterIdx: number) => filterIdx,
  ],
  (targets, filterIdx) =>
    targets.filter((target) => target.filterIdx === filterIdx),
);

export const selectAllSelectedPidSamplesByFilter = createSelector(
  [
    selectMonitoredFilterState,
    (_state: RootState, filterIdx: number) => filterIdx,
  ],
  (state, filterIdx) =>
    state.selectedPidTargets
      .filter((target) => target.filterIdx === filterIdx)
      .map((target) => ({
        target,
        pidHistory:
          state.pidSamples[
            `${target.filterIdx}:${target.direction}:${target.pidIndex}`
          ] ?? [],
      })),
);

const EMPTY_METRIC_KEYS: string[] = [];

export const selectSelectedStatusMetric = (
  state: RootState,
  filterIdx: number,
): string[] =>
  state.monitoredFilter.selectedStatusMetricByFilter[filterIdx] ??
  EMPTY_METRIC_KEYS;

const EMPTY_PARSED_STATUS: ParsedFilterStatus = { raw: '', entries: [] };

export const selectParsedStatus = (
  state: RootState,
  filterIdx: number,
): ParsedFilterStatus =>
  state.monitoredFilter.parsedStatusByFilterIdx[filterIdx] ??
  EMPTY_PARSED_STATUS;

export const selectLiveFilterStats = (
  state: RootState,
  filterIdx: number,
): MonitoredFilterStats | null =>
  state.monitoredFilter.liveFilterStatsByIdx[filterIdx] ?? null;

const selectStatusMetricSamplesByKey = (state: RootState) =>
  state.monitoredFilter.statusMetricSamples;

export const selectStatusMetricSamples = createSelector(
  [
    selectStatusMetricSamplesByKey,
    (_state: RootState, filterIdx: number) => filterIdx,
    (_state: RootState, _filterIdx: number, metricKeys: string[]) => metricKeys,
  ],
  (samplesByKey, filterIdx, metricKeys): StatusMetricSample[][] =>
    metricKeys.map(
      (metricKey) =>
        samplesByKey[buildStatusMetricKey(filterIdx, metricKey)] ?? [],
    ),
);
