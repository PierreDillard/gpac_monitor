import { memo, useMemo, useState, useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { UplotChart } from '@/components/common/charts/UplotChart';
import { useContainerSize } from '@/components/common/charts';
import { useChartData } from '../hooks/useChartData';
import { useDataMode } from '@/shared/hooks/data/useDataMode';
import { createCpuMemoryUplotConfig } from './uplotConfig';
import {
  prepareCpuMemoryData,
  calculateMemoryYMax,
  type CpuMemoryDataPoint,
} from '@/utils/charts/cpuMemory';
import { selectSystemStatsHistory } from '@/shared/store/selectors/sessionDetails/sessionDetailsSelectors';

interface CpuMemoryChartUplotProps {
  windowDuration: number;
}

export const CpuMemoryChartUplot = memo(
  ({ windowDuration }: CpuMemoryChartUplotProps) => {
    const { isHistory } = useDataMode();
    const systemStatsHistory = useSelector(selectSystemStatsHistory);
    const dataPointsRef = useRef<CpuMemoryDataPoint[]>([]);
    const containerRef = useRef<HTMLDivElement>(null);
    const dimensions = useContainerSize(containerRef);

    const dataPoints = useChartData(
      systemStatsHistory,
      isHistory ? Infinity : windowDuration,
    );

    const peakMemoryMB = useMemo(
      () =>
        dataPoints.reduce((peak, point) => Math.max(peak, point.memory_mb), 0),
      [dataPoints],
    );

    const [stableYMax, setStableYMax] = useState(() =>
      calculateMemoryYMax(peakMemoryMB),
    );

    const peakMemoryMBRef = useRef(peakMemoryMB);
    peakMemoryMBRef.current = peakMemoryMB;

    useEffect(() => {
      setStableYMax(calculateMemoryYMax(peakMemoryMBRef.current));
    }, [isHistory]);

    useEffect(() => {
      const next = calculateMemoryYMax(peakMemoryMB);
      if (next > stableYMax) setStableYMax(next);
    }, [peakMemoryMB, stableYMax]);

    const options = useMemo(
      () =>
        createCpuMemoryUplotConfig({
          memoryYAxisMax: stableYMax,
          dataPointsRef,
          width: dimensions.width,
          height: dimensions.height,
        }),
      [stableYMax, dimensions],
    );

    const data = useMemo(() => {
      dataPointsRef.current = dataPoints;
      return prepareCpuMemoryData(dataPoints).alignedData;
    }, [dataPoints]);

    return (
      <Card className="bg-monitor-panel border-transparent h-full flex flex-col">
        <CardHeader className="pb-2 flex-shrink-0">
          <CardTitle className="flex justify-center items-center gap-2 text-sm stat stat-label">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-sky-400" />
              Memory
            </span>
            /
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-red-500" />
              CPU
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-2 flex-1 min-h-0">
          <div ref={containerRef} className="w-full h-full">
            <UplotChart
              data={data}
              options={options}
              className="w-full h-full"
            />
          </div>
        </CardContent>
      </Card>
    );
  },
);

CpuMemoryChartUplot.displayName = 'CpuMemoryChartUplot';
