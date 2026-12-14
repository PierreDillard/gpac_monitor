import { memo, useState } from 'react';
import { LuArrowUpDown } from 'react-icons/lu';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SeriesLegend } from '@/components/common/charts';
import { useFilterPerformanceChartData } from '../../charts/hooks/useFilterPerformanceChartData';
import {
  BANDWIDTH_SERIES,
  PERF_SERIES_ORDER,
  formatBw,
} from '../../charts/config/bandwidthCombinedUplotConfig';
import {
  formatMicroseconds,
  formatCompactTime,
  formatAxisTime,
} from '@/utils/formatting';
import { useAdaptiveChartHeight } from '@/shared/hooks';
import type { PerfSeriesName } from '@/utils/metrics/perfMetricGraph';
import LineHistoryChart from '../../charts/LineHistoryChart';

type SeriesKey = PerfSeriesName;

interface FilterPerformanceCardProps {
  filterId: string;
  showCurrentTime?: boolean;
  windowDuration: number;
}

export const FilterPerformanceCard = memo(
  ({
    filterId,
    showCurrentTime = false,
    windowDuration,
  }: FilterPerformanceCardProps) => {
    const chartHeight = useAdaptiveChartHeight();

    const [visible, setVisible] = useState<Record<SeriesKey, boolean>>({
      outband: true,
      inband: true,
      lastTaskTime: true,
    });

    const { series, data, lastTimeUs } = useFilterPerformanceChartData(
      filterId,
      visible,
      windowDuration,
    );

    return (
      <Card className="bg-monitor-panel border-transparent">
        <CardHeader className="pb-1">
          <CardTitle className="flex items-center gap-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">
            <LuArrowUpDown className="h-4 w-4 opacity-60 shrink-0" />
            <SeriesLegend
              items={PERF_SERIES_ORDER.map((key) => ({
                key,
                label: BANDWIDTH_SERIES[key].label,
                color: BANDWIDTH_SERIES[key].color,
                active: visible[key],
                onToggle: () =>
                  setVisible((prev) => ({ ...prev, [key]: !prev[key] })),
              }))}
            />
            {showCurrentTime && lastTimeUs != null && (
              <span className="ml-auto whitespace-nowrap font-mono normal-case opacity-60 text-xs">
                last sample {formatCompactTime(lastTimeUs)}
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <LineHistoryChart
            series={series}
            data={data}
            formatX={formatCompactTime}
            formatAxisX={formatAxisTime}
            leftAxisFormat={formatBw}
            rightAxisFormat={formatMicroseconds}
            showCurrentTime={false}
            showEndLabels={false}
            height={chartHeight}
          />
        </CardContent>
      </Card>
    );
  },
);

FilterPerformanceCard.displayName = 'FilterPerformanceCard';
