import { useMemo } from 'react';
import type uPlot from 'uplot';
import { useAppSelector } from '@/shared/hooks/redux';
import { type SeriesDef } from '@/components/common/charts';
import { selectStatusMetricSamples } from '@/shared/store/selectors';
import { makeStatusValueFormatter } from '../config/statusMetricChartConfig';
import { PID_SELECTION_COLORS } from '../../tabs/pid/utils/pidColors';
import { alignSeriesByTime, sliceToTimeWindow } from '@/utils/charts';

interface StatusMetricChartData {
  series: SeriesDef[];
  data: uPlot.AlignedData;
}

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
        samplesPerMetric.map((samples) =>
          sliceToTimeWindow(
            samples,
            windowDuration,
            (sample) => sample.sessionTimeUs,
          ),
        ),
        (sample) => sample.sessionTimeUs,
        (sample) => sample.value,
      ),
    [samplesPerMetric, windowDuration],
  );

  return { series, data };
}
