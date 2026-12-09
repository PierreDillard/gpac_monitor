import { store } from '@/shared/store';
import {
  setLoading,
  setError,
  markPidReconfigured,
  markArgUpdated,
} from '@/shared/store/slices/graphSlice';
import { filtersUpdated } from '@/shared/store/actions/globalActions';
import {
  updateSessionStats,
  resetSessionStats,
  setMetricDefinitions,
} from '@/shared/store/slices/sessionStatsSlice';
import {
  setSystemStats,
  setCommandLine,
} from '@/shared/store/slices/sessionDetailsSlice';
import {
  setMonitorConfig,
  setServerProtocolVersion,
} from '@/shared/store/slices/monitorConfigSlice';
import {
  appendLogsForAllTools,
  setSubscriptionStatus,
} from '@/shared/store/slices/logsSlice';
import {
  setParsedStatuses,
  addStatusMetricSamples,
  addPIDSamples,
  addCombinedNetworkPoint,
  resetAllData,
  setLiveFilterStats,
} from '@/shared/store/slices/monitoredFilterSlice';
import { hydrateFilterArgs } from '@/shared/store/slices/filterArgumentSlice';
import { selectMetricDefinitions } from '@/shared/store/selectors';
import { buildStatusSamplesFromParsed } from '@/utils/metrics/statusMetricGraph';
import type { ParsedFilterStatus } from '@/utils/metrics/filterStatusParser';
import { buildPIDSamplesFromFilterStats } from '@/utils/metrics/pidMetricGraph';
import {
  buildPerfSamplesFromStats,
  type PerfStatEntry,
} from '@/utils/metrics/perfMetricGraph';
import {
  selectSessionStartUs,
  selectPreviousSessionStats,
  selectLastUpdateUs,
  selectSessionStats,
} from '@/shared/store/selectors/session/sessionStatsSelectors';
import { selectParsedStatus } from '@/shared/store/selectors/monitoredFilter';
import { MessageHandlerCallbacks } from '../infrastructure/messageHandler/baseMessageHandler';
import { GpacLogEntry } from '@/types/domain/gpac/log-types';
import { extractParsedStatuses } from './extractParsedStatuses';

type FilterPerfPrev = { tsUs: number; bytesSent: number; bytesDone: number };

export const createStoreCallbacks = (): MessageHandlerCallbacks => {
  const filterPrevPerf = new Map<number, FilterPerfPrev>();

  return {
    onUpdateGraphData: (data) => {
      store.dispatch(filtersUpdated(data));
    },
    onSetLoading: (loading) => store.dispatch(setLoading(loading)),
    onSetError: (error) => store.dispatch(setError(error)),
    onUpdateSessionStats: (payload) => {
      const lastTsUs = selectLastUpdateUs(store.getState());
      if (
        lastTsUs != null &&
        payload.ts_us != null &&
        payload.ts_us < lastTsUs
      ) {
        filterPrevPerf.clear();
        store.dispatch(resetSessionStats());
        store.dispatch(resetAllData());
      }
      const prevTsUs = selectLastUpdateUs(store.getState());
      store.dispatch(updateSessionStats(payload));
      const state = store.getState();
      const parsedStatuses: Record<number, ParsedFilterStatus> = {};
      for (const stat of payload.stats ?? [])
        parsedStatuses[stat.idx] = selectParsedStatus(state, stat.idx);
      const samples = buildStatusSamplesFromParsed(
        parsedStatuses,
        payload.ts_us,
        selectSessionStartUs(state),
      );
      if (samples.length > 0) store.dispatch(addStatusMetricSamples(samples));
      const perfSamples = buildPerfSamplesFromStats(
        payload.stats ?? [],
        selectPreviousSessionStats(state),
        payload.ts_us,
        prevTsUs,
        selectSessionStartUs(state),
      );
      for (const point of perfSamples)
        store.dispatch(addCombinedNetworkPoint(point));
    },
    onCpuStats: (stats) => {
      const sessionStartUs = selectSessionStartUs(store.getState());
      store.dispatch(
        setSystemStats(
          sessionStartUs === null
            ? stats
            : { ...stats, sessionTimeUs: stats.timestamp - sessionStartUs },
        ),
      );
    },
    onUpdateCommandLine: (commandLine) =>
      store.dispatch(setCommandLine(commandLine)),
    onUpdateFilterStats: (payload) => {
      const state = store.getState();
      const sessionStartUs = selectSessionStartUs(state);

      const parsedStatus = selectParsedStatus(state, payload.idx);
      const statusSamples = buildStatusSamplesFromParsed(
        { [payload.idx]: parsedStatus },
        payload.ts_us,
        sessionStartUs,
      );
      if (statusSamples.length > 0)
        store.dispatch(addStatusMetricSamples(statusSamples));

      const pidSamples = buildPIDSamplesFromFilterStats(
        payload,
        payload.ts_us,
        sessionStartUs,
      );
      if (pidSamples.length > 0) store.dispatch(addPIDSamples(pidSamples));

      if (payload.ts_us != null) {
        if (!filterPrevPerf.has(payload.idx)) {
          const lastStat = selectSessionStats(state)[String(payload.idx)];
          const lastTsUs = selectLastUpdateUs(state);
          if (lastStat && lastTsUs != null) {
            filterPrevPerf.set(payload.idx, {
              tsUs: lastTsUs,
              bytesSent: lastStat.bytes_sent,
              bytesDone: lastStat.bytes_done,
            });
          }
        }
        const prev = filterPrevPerf.get(payload.idx);
        if (prev) {
          const curr: PerfStatEntry = {
            idx: payload.idx,
            bytes_sent: payload.bytes_sent,
            bytes_done: payload.bytes_done,
            last_task_time: payload.last_task_time,
          };
          const prevEntry: PerfStatEntry = {
            idx: payload.idx,
            bytes_sent: prev.bytesSent,
            bytes_done: prev.bytesDone,
          };
          const perfSamples = buildPerfSamplesFromStats(
            [curr],
            { [String(payload.idx)]: prevEntry },
            payload.ts_us,
            prev.tsUs,
            sessionStartUs,
          );
          for (const point of perfSamples)
            store.dispatch(addCombinedNetworkPoint(point));
        }
        filterPrevPerf.set(payload.idx, {
          tsUs: payload.ts_us,
          bytesSent: payload.bytes_sent,
          bytesDone: payload.bytes_done,
        });
      }
    },
    onLiveFilterStats: (filter) => store.dispatch(setLiveFilterStats(filter)),
    onLogsUpdate: (logs: GpacLogEntry[]) => {
      store.dispatch(appendLogsForAllTools(logs));
    },
    onLogSubscriptionChange: (isSubscribed: boolean) =>
      store.dispatch(setSubscriptionStatus(isSubscribed)),
    onPidReconfigured: (indexes: number[]) =>
      store.dispatch(markPidReconfigured(indexes)),
    onArgUpdated: (indexes: number[]) =>
      store.dispatch(markArgUpdated(indexes)),
    onFilterArgs: (argsByFilter) =>
      store.dispatch(hydrateFilterArgs(argsByFilter)),
    onSetMetricDefinitions: (definitions) =>
      store.dispatch(setMetricDefinitions(definitions)),
    onSetMonitorConfig: (intervals) =>
      store.dispatch(setMonitorConfig(intervals)),
    onSetServerProtocolVersion: (version) =>
      store.dispatch(setServerProtocolVersion(version)),
    onFilterStatuses: (entries) => {
      const state = store.getState();
      const changedEntries = entries.filter(
        (entry) =>
          selectParsedStatus(state, entry.idx).raw !== (entry.status ?? ''),
      );
      if (changedEntries.length === 0) return;
      store.dispatch(
        setParsedStatuses(
          extractParsedStatuses(changedEntries, selectMetricDefinitions(state)),
        ),
      );
    },
  };
};
