import { memo } from 'react';
import { useAdaptiveChartHeight } from '@/shared/hooks';
import type { PIDMetricMode } from '../../../types/pid';
import { usePIDChartData } from '../../charts/hooks/usePIDChartData';
import { MODE_FORMATTERS } from '../../charts/config/pidHistoryChartConfig';
import { formatCompactTime, formatAxisTime } from '@/utils/formatting';
import LineHistoryChart from '../../charts/LineHistoryChart';

interface PIDGraphPanelProps {
  filterIdx: number;
  mode: PIDMetricMode;
  showEndLabels: boolean;
  windowDuration: number;
  showSessionTimeLabel?: boolean;
}

const PIDGraphPanel = memo(
  ({ filterIdx, mode, showEndLabels, windowDuration }: PIDGraphPanelProps) => {
    const chartHeight = useAdaptiveChartHeight();
    const { series, data } = usePIDChartData(filterIdx, mode, windowDuration);

    if (series.length === 0) return null;

    return (
      <div className="p-2">
        <LineHistoryChart
          series={series}
          data={data}
          formatX={formatCompactTime}
          formatAxisX={formatAxisTime}
          leftAxisFormat={MODE_FORMATTERS[mode]}
          showCurrentTime
          showEndLabels={showEndLabels}
          height={chartHeight}
        />
      </div>
    );
  },
);

PIDGraphPanel.displayName = 'PIDGraphPanel';

export default PIDGraphPanel;
