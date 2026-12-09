import { formatBitrate } from '@/utils/formatting/numbers';
import { formatMicroseconds } from '@/utils/formatting';
import { type SeriesDef } from '@/components/common/charts';
import type { PerfSeriesName } from '@/utils/metrics/perfMetricGraph';

export const formatBw = (value: number) => formatBitrate(value * 8);

export const BANDWIDTH_SERIES: Record<PerfSeriesName, SeriesDef> = {
  outband: { label: 'Outband', color: '#10b981', formatValue: formatBw },
  inband: { label: 'Inband', color: '#3b82f6', formatValue: formatBw },
  lastTaskTime: {
    label: 'Filter Proc. Time',
    color: '#f59e0b',
    formatValue: formatMicroseconds,
    yAxis: 'right',
  },
};

export const PERF_SERIES_ORDER = Object.keys(
  BANDWIDTH_SERIES,
) as PerfSeriesName[];
