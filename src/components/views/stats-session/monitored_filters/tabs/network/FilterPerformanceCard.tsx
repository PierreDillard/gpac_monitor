import { memo, useMemo, useState } from 'react';
import { LuArrowUpDown } from 'react-icons/lu';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type uPlot from 'uplot';
import { SeriesLegend } from '@/components/common/charts';
import { useFilterPerformanceChartData } from '../../charts/hooks/useFilterPerformanceChartData';
import {
  BANDWIDTH_SERIES,
  formatBw,
} from '../../charts/config/bandwidthCombinedUplotConfig';
import {
  formatMicroseconds,
  formatCompactTime,
  formatAxisTime,
} from '@/utils/formatting';
import { useAdaptiveChartHeight } from '@/shared/hooks';
import { alignSeriesByTime, sliceToTimeWindow } from '@/utils/charts';
import type { ChartDataPoint } from '@/shared/store/slices/monitoredFilterSlice';
import type { PerfSeriesName } from '@/utils/metrics/perfMetricGraph';
import LineHistoryChart from '../../charts/LineHistoryChart';

type SeriesKey = PerfSeriesName;

const SERIES_ORDER = Object.keys(BANDWIDTH_SERIES) as SeriesKey[];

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

    const { outbandPoints, inbandPoints, lastTaskTimePoints } =
      useFilterPerformanceChartData({ filterId });

    const data = useMemo((): uPlot.AlignedData => {
      const getTimeUs = (point: ChartDataPoint) => point.sessionTimeUs;
      const pointsBySeries: Record<SeriesKey, ChartDataPoint[]> = {
        outband: outbandPoints,
        inband: inbandPoints,
        lastTaskTime: lastTaskTimePoints,
      };
      const [timesUs, ...columns] = alignSeriesByTime(
        SERIES_ORDER.map((key) =>
          sliceToTimeWindow(pointsBySeries[key], windowDuration, getTimeUs),
        ),
        getTimeUs,
        (point) => point.value,
      );
      return [
        timesUs,
        ...columns.filter((_column, index) => visible[SERIES_ORDER[index]]),
      ] as uPlot.AlignedData;
    }, [
      outbandPoints,
      inbandPoints,
      lastTaskTimePoints,
      visible,
      windowDuration,
    ]);

    const filteredSeries = useMemo(
      () =>
        SERIES_ORDER.filter((key) => visible[key]).map(
          (key) => BANDWIDTH_SERIES[key],
        ),
      [visible],
    );

    const lastTs =
      outbandPoints.at(-1)?.sessionTimeUs ?? inbandPoints.at(-1)?.sessionTimeUs;

    return (
      <Card className="bg-monitor-panel border-transparent">
        <CardHeader className="pb-1">
          <CardTitle className="flex items-center gap-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">
            <LuArrowUpDown className="h-4 w-4 opacity-60 shrink-0" />
            <SeriesLegend
              items={SERIES_ORDER.map((key) => ({
                key,
                label: BANDWIDTH_SERIES[key].label,
                color: BANDWIDTH_SERIES[key].color,
                active: visible[key],
                onToggle: () =>
                  setVisible((prev) => ({ ...prev, [key]: !prev[key] })),
              }))}
            />
            {showCurrentTime && lastTs != null && (
              <span className="ml-auto font-mono normal-case opacity-60 text-xs">
                {formatCompactTime(lastTs)}
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <LineHistoryChart
            series={filteredSeries}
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
