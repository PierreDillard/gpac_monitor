import {
  FilterType,
  GraphFilterData,
  GpacStreamType,
} from '@/types/domain/gpac';

/**
 * Default color when stream type is unknown
 */
export const DEFAULT_STREAM_COLOR = '#E11D48';

/**
 * Hex color per filter type (graph, legend, properties header); badge classes are in BADGE_CLASSES
 */
export const FILTER_COLORS: Record<FilterType, string> = {
  video: '#3b82f6',
  audio: '#10b981',
  text: '#f59e0b',
  file: DEFAULT_STREAM_COLOR,
};

/**
 * Labels for filter types
 */
export const FILTER_LABELS: Record<FilterType, string> = {
  video: 'Video',
  audio: 'Audio',
  text: 'Text',
  file: 'File',
};

/**
 * Get color for a filter type
 */
export const getFilterColor = (filterType: FilterType): string => {
  return FILTER_COLORS[filterType];
};

/**
 * Tailwind badge classes (bg + text + border) for each filter type
 */
export const BADGE_CLASSES: Record<FilterType, string> = {
  video: 'bg-blue-900/40 text-blue-300 border-blue-700/50',
  audio: 'bg-emerald-900/40 text-emerald-300 border-emerald-700/50',
  text: 'bg-amber-900/40 text-amber-300 border-amber-700/50',
  file: 'bg-rose-900/40 text-rose-300 border-rose-700/50',
};

/**
 * Short label (single letter) per GPAC stream type — used in PID type badges
 */
export const STREAM_TYPE_SHORT_LABEL: Partial<Record<GpacStreamType, string>> =
  {
    [GpacStreamType.Visual]: 'V',
    [GpacStreamType.Audio]: 'A',
    [GpacStreamType.Text]: 'T',
    [GpacStreamType.Metadata]: 'M',
    [GpacStreamType.File]: 'F',
  };

/**
 * Returns the badge label + Tailwind className for a given GPAC stream type
 */
export const getStreamTypeBadgeConfig = (
  type: GpacStreamType,
): { label: string; className: string } => {
  const filterType = mapStreamTypeToFilterType(type);
  return {
    label: STREAM_TYPE_SHORT_LABEL[type] ?? type?.[0]?.toUpperCase() ?? '?',
    className: BADGE_CLASSES[filterType],
  };
};

/**
 * Map GPAC stream type to FilterType (exact keys: Visual, Audio, Text, File; other types have no entry)
 */
export const STREAM_TYPE_TO_FILTER: Partial<
  Record<GpacStreamType, FilterType>
> = {
  [GpacStreamType.Visual]: 'video',
  [GpacStreamType.Audio]: 'audio',
  [GpacStreamType.Text]: 'text',
  [GpacStreamType.File]: 'file',
};

const mapStreamTypeToFilterType = (type: string): FilterType => {
  return STREAM_TYPE_TO_FILTER[type as GpacStreamType] ?? 'file';
};

/**
 * Determine filter type based on PID stream types
 * Extracted from GraphOperations for reusability
 */
const determineFilterType = (filter: GraphFilterData): FilterType => {
  // Collect stream types from output PIDs, fallback to input PIDs
  const pids = filter.opid.length > 0 ? filter.opid : (filter.ipid ?? []);

  for (const pid of pids) {
    if (pid.stream_type) {
      const mapped = STREAM_TYPE_TO_FILTER[pid.stream_type];
      if (mapped) return mapped;
    }
  }
  return 'file';
};

export { determineFilterType };

/**
 * Get filter info by idx from filters array
 */
export const getFilterInfoByIdx = (
  filters: GraphFilterData[],
  filterIdx: number,
): {
  name: string;
  streamTypeColor: string;
  streamType: FilterType;
  streamTypeLabel: string;
} => {
  const filter = filters.find((f) => f.idx === filterIdx);
  if (!filter) {
    return {
      name: `Filter ${filterIdx}`,
      streamTypeColor: DEFAULT_STREAM_COLOR,
      streamType: 'file',
      streamTypeLabel: 'Unknown',
    };
  }
  const filterType = determineFilterType(filter);
  return {
    name: filter.name,
    streamTypeColor: FILTER_COLORS[filterType],
    streamType: filterType,
    streamTypeLabel: FILTER_LABELS[filterType],
  };
};
