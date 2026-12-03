import type { TimelineViewport } from './timelineViewport';

const visibleEndUs = (viewport: TimelineViewport) =>
  viewport.visibleStartUs + viewport.visibleDurationUs;

/** Session time where Play starts: the playhead if visible and playback has not ended, otherwise the visible window start. */
export function getPlayStartUs(
  viewport: TimelineViewport,
  playheadUs: number,
  isEnded: boolean,
): number {
  const isVisible =
    playheadUs >= viewport.visibleStartUs &&
    playheadUs <= visibleEndUs(viewport);
  return isVisible && !isEnded ? playheadUs : viewport.visibleStartUs;
}

/** New visible window start (the playhead itself) once the playhead reaches the right edge; null before that or when the window already ends at the session end. */
export function getPagedStartUs(
  viewport: TimelineViewport,
  playheadUs: number,
): number | null {
  const endUs = visibleEndUs(viewport);
  if (playheadUs < endUs || endUs >= viewport.sessionDurationUs) return null;
  return playheadUs;
}
