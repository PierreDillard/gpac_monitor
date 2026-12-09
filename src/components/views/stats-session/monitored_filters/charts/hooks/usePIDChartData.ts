import { useMemo, useRef } from 'react';
import type uPlot from 'uplot';
import { type SeriesDef } from '@/components/common/charts';
import { alignSeriesByTime } from '@/utils/charts';
import type { PIDMetricMode, PIDMetricSample } from '../../../types/pid';
import { MODE_FORMATTERS, extractValue } from '../config/pidHistoryChartConfig';

export interface PIDSeriesEntry {
  pidHistory: PIDMetricSample[];
  label: string;
  color: string;
  metricLabel?: string;
}

export function usePIDChartData(
  entries: PIDSeriesEntry[],
  mode: PIDMetricMode,
) {
  const seriesCacheRef = useRef<{ key: string; value: SeriesDef[] }>({
    key: '',
    value: [],
  });
  const seriesKey =
    mode +
    '|' +
    entries
      .map(
        (entry) => `${entry.label}|${entry.color}|${entry.metricLabel ?? ''}`,
      )
      .join(',');

  if (seriesCacheRef.current.key !== seriesKey) {
    seriesCacheRef.current = {
      key: seriesKey,
      value: entries.map((entry) => ({
        label: entry.label,
        color: entry.color,
        formatValue: MODE_FORMATTERS[mode],
        fill: `${entry.color}15`,
        strokeWidth: 1.5,
        metricLabel: entry.metricLabel,
      })),
    };
  }

  const series = seriesCacheRef.current.value;

  const data = useMemo(
    (): uPlot.AlignedData =>
      alignSeriesByTime(
        entries.map((entry) => entry.pidHistory),
        (sample) => sample.sessionTimeUs,
        (sample) => extractValue(sample, mode),
      ),
    [entries, mode],
  );

  return { series, data };
}
