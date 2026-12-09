import type uPlot from 'uplot';
import { sliceToTimeWindow } from './duration';

/**
 * Cuts each series to the time window, then puts all series on one shared time axis for uPlot.
 *
 * Each series keeps its points from its own last point back `windowDurationMs` milliseconds.
 * Every time found in any kept series becomes one entry of the axis, sorted ascending.
 *
 * @param seriesPoints - One array of points per series, each sorted by time.
 * @param getTimeUs - Time of a point, in session microseconds.
 * @param getValue - Value of a point; `null` draws a gap.
 * @param windowDurationMs - Window kept per series, in milliseconds; `Infinity` keeps every point.
 * @returns `[times, ...columns]`: times in microseconds, then one value column per series,
 *   `null` where a series has no point at that time; `[[0], [null], …]` when no series has a point.
 */
export const alignSeriesByTime = <Point>(
  seriesPoints: Point[][],
  getTimeUs: (point: Point) => number,
  getValue: (point: Point) => number | null,
  windowDurationMs = Infinity,
): uPlot.AlignedData => {
  const visiblePoints = seriesPoints.map((points) =>
    sliceToTimeWindow(points, windowDurationMs, getTimeUs),
  );
  const timesUs = [...new Set(visiblePoints.flat().map(getTimeUs))].sort(
    (earlier, later) => earlier - later,
  );
  if (timesUs.length === 0)
    return [[0], ...visiblePoints.map(() => [null])] as uPlot.AlignedData;
  const columns = visiblePoints.map((points) => {
    const valueByTimeUs = new Map(
      points.map((point) => [getTimeUs(point), getValue(point)]),
    );
    return timesUs.map((timeUs) => valueByTimeUs.get(timeUs) ?? null);
  });
  return [timesUs, ...columns] as uPlot.AlignedData;
};
