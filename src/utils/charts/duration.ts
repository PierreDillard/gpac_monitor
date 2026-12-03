/**
 * Chart duration utilities - shared by the CPU, Network, Status and PID charts
 * @module
 */

/** Supported time windows for charts. */
export type ChartDuration = '20s' | '1min' | '5min' | '10min' | 'unlimited';

/**
 * Maximum number of CPU/system samples kept in `systemStatsHistory`, whatever the chart duration.
 */
export const UNLIMITED_MAX_POINTS = 10000;

/**
 * Duration labels for UI display
 */
export const DURATION_LABELS: Record<ChartDuration, string> = {
  '20s': '20s',
  '1min': '1m',
  '5min': '5m',
  '10min': '10m',
  unlimited: '∞',
};

/**
 * Convert duration string to milliseconds
 *
 * @param duration - Chart duration ('20s', '1min', '5min', '10min', 'unlimited')
 * @returns Duration in milliseconds, or Infinity for unlimited
 */
export const getDurationInMs = (duration: ChartDuration): number => {
  switch (duration) {
    case '20s':
      return 20000;
    case '1min':
      return 60000;
    case '5min':
      return 300000;
    case '10min':
      return 600000;
    case 'unlimited':
      return Infinity;
    default:
      return 60000;
  }
};

export const sliceToTimeWindow = <Point>(
  points: Point[],
  windowDurationMs: number,
  getTimeUs: (point: Point) => number,
): Point[] => {
  const lastPoint = points[points.length - 1];
  if (!lastPoint || windowDurationMs === Infinity) return points;
  const cutoffUs = getTimeUs(lastPoint) - windowDurationMs * 1000;
  const firstVisibleIndex = points.findIndex(
    (point) => getTimeUs(point) >= cutoffUs,
  );
  return points.slice(firstVisibleIndex);
};
