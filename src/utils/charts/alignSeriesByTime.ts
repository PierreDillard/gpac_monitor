import type uPlot from 'uplot';

export const alignSeriesByTime = <Point>(
  seriesPoints: Point[][],
  getTimeUs: (point: Point) => number,
  getValue: (point: Point) => number | null,
): uPlot.AlignedData => {
  const timesUs = [...new Set(seriesPoints.flat().map(getTimeUs))].sort(
    (earlier, later) => earlier - later,
  );
  if (timesUs.length === 0)
    return [[0], ...seriesPoints.map(() => [null])] as uPlot.AlignedData;
  const columns = seriesPoints.map((points) => {
    const valueByTimeUs = new Map(
      points.map((point) => [getTimeUs(point), getValue(point)]),
    );
    return timesUs.map((timeUs) => valueByTimeUs.get(timeUs) ?? null);
  });
  return [timesUs, ...columns] as uPlot.AlignedData;
};
