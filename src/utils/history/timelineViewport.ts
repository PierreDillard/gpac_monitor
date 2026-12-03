export const MIN_VISIBLE_DURATION_US = 1_000_000;

export interface TimelineViewport {
  sessionDurationUs: number;
  visibleStartUs: number;
  visibleDurationUs: number;
}

/** Keeps the visible window inside [0, sessionDuration], at least MIN_VISIBLE_DURATION_US long (so it overflows a shorter session); never mutates the input. */
export function clampViewport(viewport: TimelineViewport): TimelineViewport {
  const visibleDurationUs = Math.max(
    MIN_VISIBLE_DURATION_US,
    Math.min(viewport.visibleDurationUs, viewport.sessionDurationUs),
  );
  const maxVisibleStartUs = viewport.sessionDurationUs - visibleDurationUs;
  const visibleStartUs = Math.max(
    0,
    Math.min(viewport.visibleStartUs, maxVisibleStartUs),
  );
  return { ...viewport, visibleStartUs, visibleDurationUs };
}

/** Scales the visible duration by zoomFactor (between MIN_VISIBLE_DURATION_US and the session duration) and centers it on anchorTimeUs as far as the session bounds allow. */
export function zoomViewportAroundTime(
  viewport: TimelineViewport,
  anchorTimeUs: number,
  zoomFactor: number,
): TimelineViewport {
  const nextVisibleDurationUs = Math.max(
    MIN_VISIBLE_DURATION_US,
    Math.min(
      viewport.sessionDurationUs,
      viewport.visibleDurationUs * zoomFactor,
    ),
  );
  const visibleStartUs = anchorTimeUs - nextVisibleDurationUs / 2;
  return clampViewport({
    ...viewport,
    visibleStartUs,
    visibleDurationUs: nextVisibleDurationUs,
  });
}

/** Centers the visible window on timeUs as far as the session bounds allow; its duration changes only if it was out of bounds. */
export function centerViewportOnTime(
  viewport: TimelineViewport,
  timeUs: number,
): TimelineViewport {
  return clampViewport({
    ...viewport,
    visibleStartUs: timeUs - viewport.visibleDurationUs / 2,
  });
}
