import { useMemo } from 'react';
import type uPlot from 'uplot';
import { useAppSelector } from '@/shared/hooks/redux';
import {
  selectFilterNetworkChartData,
  selectFilterLastTaskTimeData,
} from '@/shared/store/selectors';
import type { ChartDataPoint } from '@/shared/store/slices/monitoredFilterSlice';
import { alignSeriesByTime } from '@/utils/charts';
import type { PerfSeriesName } from '@/utils/metrics/perfMetricGraph';
import {
  BANDWIDTH_SERIES,
  PERF_SERIES_ORDER,
} from '../config/bandwidthCombinedUplotConfig';

/**
 * Chart data for the performance of one filter (outband, inband, processing time), cut to the
 * time window.
 *
 * @param filterId - Id of the monitored filter.
 * @param visible - Curves shown. Hidden curves are removed after alignment, so the time axis
 *   stays the same whatever is hidden.
 * @param windowDuration - Time window in milliseconds; `Infinity` keeps the whole session.
 * @returns `series` and `data` of the shown curves, ready for `LineHistoryChart`, and
 *   `lastTimeUs`: time of the last outband point (else inband), `undefined` before the first one.
 */
export const useFilterPerformanceChartData = (
  filterId: string,
  visible: Record<PerfSeriesName, boolean>,
  windowDuration: number,
) => {
  const rawNetwork = useAppSelector((state) =>
    selectFilterNetworkChartData(state, filterId),
  );
  const lastTaskTimePoints = useAppSelector((state) =>
    selectFilterLastTaskTimeData(state, filterId),
  );

  const outbandPoints = useMemo(
    () => rawNetwork?.outband ?? [],
    [rawNetwork?.outband],
  );
  const inbandPoints = useMemo(
    () => rawNetwork?.inband ?? [],
    [rawNetwork?.inband],
  );

  const data = useMemo((): uPlot.AlignedData => {
    const pointsBySeries: Record<PerfSeriesName, ChartDataPoint[]> = {
      outband: outbandPoints,
      inband: inbandPoints,
      lastTaskTime: lastTaskTimePoints,
    };
    const [timesUs, ...columns] = alignSeriesByTime(
      PERF_SERIES_ORDER.map((key) => pointsBySeries[key]),
      (point) => point.sessionTimeUs,
      (point) => point.value,
      windowDuration,
    );
    return [
      timesUs,
      ...columns.filter((_column, index) => visible[PERF_SERIES_ORDER[index]]),
    ] as uPlot.AlignedData;
  }, [
    outbandPoints,
    inbandPoints,
    lastTaskTimePoints,
    visible,
    windowDuration,
  ]);

  const series = useMemo(
    () =>
      PERF_SERIES_ORDER.filter((key) => visible[key]).map(
        (key) => BANDWIDTH_SERIES[key],
      ),
    [visible],
  );

  const lastTimeUs =
    outbandPoints.at(-1)?.sessionTimeUs ?? inbandPoints.at(-1)?.sessionTimeUs;

  return { series, data, lastTimeUs };
};
