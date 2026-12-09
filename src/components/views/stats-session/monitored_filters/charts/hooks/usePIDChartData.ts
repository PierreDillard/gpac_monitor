import { useMemo, useRef } from 'react';
import type uPlot from 'uplot';
import { useAppSelector } from '@/shared/hooks/redux';
import { type SeriesDef } from '@/components/common/charts';
import { selectAllSelectedPidSamplesByFilter } from '@/shared/store/selectors';
import { alignSeriesByTime } from '@/utils/charts';
import type { PIDMetricMode } from '../../../types/pid';
import { PID_SELECTION_COLORS } from '../../tabs/pid/utils/pidColors';
import {
  MODE_FORMATTERS,
  PID_METRICS_BY_KEY,
  extractValue,
} from '../config/pidHistoryChartConfig';

/**
 * Chart data for the PIDs selected on one filter, one curve per PID for the same metric,
 * cut to the time window.
 *
 * @param filterIdx - Index of the monitored filter.
 * @param mode - PID metric drawn for every selected PID.
 * @param windowDuration - Time window in milliseconds; `Infinity` keeps the whole session.
 * @returns `series` (label, color, value format of each curve) and `data` (shared time axis,
 *   then one value column per PID), ready for `LineHistoryChart`.
 */
export function usePIDChartData(
  filterIdx: number,
  mode: PIDMetricMode,
  windowDuration: number,
) {
  const allSamples = useAppSelector((state) =>
    selectAllSelectedPidSamplesByFilter(state, filterIdx),
  );
  const seriesCacheRef = useRef<{ key: string; value: SeriesDef[] }>({
    key: '',
    value: [],
  });
  const labels = allSamples.map(({ target }) =>
    target.streamTypeLabel
      ? `PID ${target.pidIndex} (${target.streamTypeLabel})`
      : `PID ${target.pidIndex}`,
  );
  const seriesKey = mode + '|' + labels.join(',');

  if (seriesCacheRef.current.key !== seriesKey) {
    seriesCacheRef.current = {
      key: seriesKey,
      value: labels.map((label, index) => {
        const color = PID_SELECTION_COLORS[index];
        return {
          label,
          color,
          formatValue: MODE_FORMATTERS[mode],
          fill: `${color}15`,
          strokeWidth: 1.5,
          metricLabel: PID_METRICS_BY_KEY[mode].label,
        };
      }),
    };
  }

  const series = seriesCacheRef.current.value;

  const data = useMemo(
    (): uPlot.AlignedData =>
      alignSeriesByTime(
        allSamples.map(({ pidHistory }) => pidHistory),
        (sample) => sample.sessionTimeUs,
        (sample) => extractValue(sample, mode),
        windowDuration,
      ),
    [allSamples, mode, windowDuration],
  );

  return { series, data };
}
