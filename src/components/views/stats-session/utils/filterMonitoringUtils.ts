import { Widget, WidgetType } from '@/types/ui/widget';
import { EnrichedFilterOverview } from '@/types/domain/gpac/model';

/**
 * Check if a filter is currently detached (displayed in separate widget)
 */
export const isFilterDetached = (
  filterIdx: number,
  activeWidgets: Widget[],
): boolean => {
  return activeWidgets.some(
    (w) =>
      w.type === WidgetType.FILTERSESSION &&
      w.isDetached === true &&
      w.detachedFilterIdx === filterIdx,
  );
};

/**
 * Check if a filter is in the given monitored-filter map (inline and/or detached, per caller)
 */
export const isFilterMonitored = (
  filterIdx: number,
  monitoredFilters: Map<number, EnrichedFilterOverview>,
): boolean => {
  return monitoredFilters.has(filterIdx);
};

/** Parses the decimal prefix after `filter-` ("filter-0" → 0); returns null for other tab IDs, NaN if parsing fails. */
export const getFilterIdxFromTab = (activeTab: string): number | null => {
  return activeTab.startsWith('filter-')
    ? parseInt(activeTab.replace('filter-', ''), 10)
    : null;
};
