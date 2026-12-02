import { createSelector } from '@reduxjs/toolkit';
import {
  GpacLogEntry,
  GpacLogLevel,
  LOG_LEVEL_VALUES,
} from '@/types/domain/gpac/log-types';
import {
  selectLogBuffers,
  selectCurrentTool,
  selectLevelsByTool,
  selectDefaultAllLevel,
  selectVisibleToolsFilter,
  selectUIFilter,
  selectTimestampMode,
} from './logsSelectors';
import { getAlertKeysForLog } from '../../slices/logs/logs.helpers';

/** Filter log entries based on log level hierarchy */
const filterLogsByLevel = (
  logs: GpacLogEntry[],
  globalLevel: GpacLogLevel,
): GpacLogEntry[] => {
  const levelThresholds: Record<GpacLogLevel, number> = {
    [GpacLogLevel.QUIET]: 0,
    [GpacLogLevel.ERROR]: 1,
    [GpacLogLevel.WARNING]: 2,
    [GpacLogLevel.INFO]: 3,
    [GpacLogLevel.DEBUG]: 4,
  };

  const maxLevel = levelThresholds[globalLevel];
  if (globalLevel === GpacLogLevel.QUIET && maxLevel === 0) {
    return logs.filter((log: GpacLogEntry) => log.level === 0);
  }

  // Filter by threshold: show all logs <= maxLevel
  return logs.filter((log: GpacLogEntry) => log.level <= maxLevel);
};

/**
 * Returns the logs to display, sorted by timestamp. With an active UI filter or
 * several selected tools, merges all tool buffers and applies the UI filter;
 * otherwise returns the current tool's logs at its effective level.
 */
export const selectVisibleLogs = createSelector(
  [
    selectLogBuffers,
    selectCurrentTool,
    selectLevelsByTool,
    selectDefaultAllLevel,
    selectVisibleToolsFilter,
    selectUIFilter,
    selectTimestampMode,
  ],
  (
    buffers,
    currentTool,
    levelsByTool,
    defaultAllLevel,
    visibleToolsFilter,
    uiFilter,
    timestampMode,
  ) => {
    let rawLogs: GpacLogEntry[];

    // UI Filter active = force ALL mode (show logs from ALL configured tools)
    const isUIFilterActive =
      uiFilter &&
      ((uiFilter.levels && uiFilter.levels.length > 0) ||
        (uiFilter.filterKeys && uiFilter.filterKeys.length > 0));
    const isAllMode =
      isUIFilterActive || (visibleToolsFilter && visibleToolsFilter.length > 1);

    if (isAllMode) {
      // ALL mode: show logs from all tools
      const toolsToInclude = Object.keys(buffers);

      // Get logs from all tools and sort by chosen timestamp mode
      rawLogs = toolsToInclude
        .map((tool) => buffers[tool as keyof typeof buffers] || [])
        .flat()
        .sort((a, b) => {
          const timeA =
            timestampMode === 'absolute' && a.timestampMs
              ? a.timestampMs
              : a.timestamp;
          const timeB =
            timestampMode === 'absolute' && b.timestampMs
              ? b.timestampMs
              : b.timestamp;
          return timeA - timeB;
        });
    } else {
      // Single tool selected - get only logs from that tool
      rawLogs = buffers[currentTool] || [];

      // For specific tools, get effective level and filter
      // Use the tool's configured level if it exists, otherwise use the default
      const effectiveLevel = levelsByTool[currentTool] ?? defaultAllLevel;

      // Filter by effective level (preserving history in buffers)
      rawLogs = filterLogsByLevel(rawLogs, effectiveLevel);

      // Sort by chosen timestamp mode (create copy to avoid mutation)
      rawLogs = [...rawLogs].sort((a, b) => {
        const timeA =
          timestampMode === 'absolute' && a.timestampMs
            ? a.timestampMs
            : a.timestamp;
        const timeB =
          timestampMode === 'absolute' && b.timestampMs
            ? b.timestampMs
            : b.timestamp;
        return timeA - timeB;
      });
    }

    // Apply UI filter (Layer 2: view layer) if present
    if (isUIFilterActive) {
      // Filter by levels if specified
      if (uiFilter.levels && uiFilter.levels.length > 0) {
        const allowedLevels = uiFilter.levels.map(
          (level) => LOG_LEVEL_VALUES[level],
        );
        rawLogs = rawLogs.filter((log) => allowedLevels.includes(log.level));
      }

      // Filter by filterKeys if specified (caller or thread_id)
      if (uiFilter.filterKeys && uiFilter.filterKeys.length > 0) {
        rawLogs = rawLogs.filter((log) => {
          // Use helper to get all filter keys (ensures consistency with alert counting)
          const logFilterKeys = getAlertKeysForLog(log);

          // Match if ANY of the log's keys is in the requested filterKeys
          return logFilterKeys.some((key) =>
            uiFilter.filterKeys?.includes(key),
          );
        });
      }
    }

    return rawLogs;
  },
);

/** Count only warning and error logs for UX display */
export const selectCriticalLogsCount = createSelector(
  [selectVisibleLogs],
  (visibleLogs) => {
    // level is numeric: 1=error, 2=warning
    return visibleLogs.filter((log) => log.level === 1 || log.level === 2)
      .length;
  },
);
