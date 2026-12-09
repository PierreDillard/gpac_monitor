import { useMemo } from 'react';
import type uPlot from 'uplot';
import { useAppSelector } from '@/shared/hooks/redux';
import { type SeriesDef } from '@/components/common/charts';
import { selectStatusMetricSamples } from '@/shared/store/selectors';
import { makeStatusValueFormatter } from '../config/statusMetricChartConfig';
import { PID_SELECTION_COLORS } from '../../tabs/pid/utils/pidColors';
import { alignSeriesByTime } from '@/utils/charts';

interface StatusMetricChartData {
  series: SeriesDef[];
  data: uPlot.AlignedData;
}

/**
 * Chart data for the status metrics selected on one filter, cut to the time window.
 *
 * @param filterIdx - Index of the monitored filter.
 * @param selectedKeys - Status metric keys to draw: one curve per key, in this order.
 * @param windowDuration - Time window in milliseconds; `Infinity` keeps the whole session.
 * @returns `series` (label, color, value format of each curve) and `data` (shared time axis,
 *   then one value column per key), ready for `LineHistoryChart`.
 */
export function useStatusMetricChartData(
  filterIdx: number,
  selectedKeys: string[],
  windowDuration: number,
): StatusMetricChartData {
  const samplesPerMetric = useAppSelector((state) =>
    selectStatusMetricSamples(state, filterIdx, selectedKeys),
  );

  const series = useMemo<SeriesDef[]>(
    () =>
      selectedKeys.map((key, index) => {
        const color = PID_SELECTION_COLORS[index % PID_SELECTION_COLORS.length];
        return {
          label: key,
          color,
          formatValue: makeStatusValueFormatter(),
          fill: `${color}15`,
          strokeWidth: 1.5,
        };
      }),
    [selectedKeys],
  );

  const data = useMemo(
    (): uPlot.AlignedData =>
      alignSeriesByTime(
        samplesPerMetric,
        (sample) => sample.sessionTimeUs,
        (sample) => sample.value,
        windowDuration,
      ),
    [samplesPerMetric, windowDuration],
  );

  return { series, data };
}
