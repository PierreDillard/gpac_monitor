import { Widget, WidgetType } from '@/types/ui/widget';
import { IconType } from 'react-icons';
import LogsMonitor from '../views/logs/LogsMonitor';
import MetricsMonitor from '../views/cpu/MetricsMonitor';
import GraphMonitor from '../views/graph/GraphMonitor';
import MultiFilterMonitor from '../views/stats-session/session-overview/entry';
import PreviewsMonitor from '../views/previews/PreviewsMonitor';
import { generateID } from '@/utils/core';
import { widgetIcons } from './widgetIcons';

export interface WidgetDefinition {
  type: WidgetType;
  title: string;
  icon: IconType;
  component: React.ElementType;
  defaultSize: { w: number; h: number };
  minWidth: number;
}

export const widgetRegistry: Record<WidgetType, WidgetDefinition> = {
  [WidgetType.FILTERSESSION]: {
    type: WidgetType.FILTERSESSION,
    title: 'Session Filters',
    icon: widgetIcons[WidgetType.FILTERSESSION],
    component: MultiFilterMonitor,
    defaultSize: { w: 18, h: 6 },
    minWidth: 10,
  },
  [WidgetType.GRAPH]: {
    type: WidgetType.GRAPH,
    title: 'Pipeline Graph',
    icon: widgetIcons[WidgetType.GRAPH],
    component: GraphMonitor,
    defaultSize: { w: 16, h: 6 },
    minWidth: 2,
  },
  [WidgetType.METRICS]: {
    type: WidgetType.METRICS,
    title: 'System Metrics',
    icon: widgetIcons[WidgetType.METRICS],
    component: MetricsMonitor,
    defaultSize: { w: 6, h: 6 },
    minWidth: 4,
  },
  [WidgetType.LOGS]: {
    type: WidgetType.LOGS,
    title: 'System Logs',
    icon: widgetIcons[WidgetType.LOGS],
    component: LogsMonitor,
    defaultSize: { w: 8, h: 6 },
    minWidth: 2,
  },
  [WidgetType.PREVIEWS]: {
    type: WidgetType.PREVIEWS,
    title: 'Previews',
    icon: widgetIcons[WidgetType.PREVIEWS],
    component: PreviewsMonitor,
    defaultSize: { w: 6, h: 8 },
    minWidth: 4,
  },
};

export const createWidgetInstance = (type: WidgetType): Widget | null => {
  const def = widgetRegistry[type];
  if (!def) return null;

  const { w, h } = def.defaultSize;

  return { id: generateID(type), type, title: def.title, x: 0, y: 0, w, h };
};

export const getAllWidgets = (): WidgetDefinition[] =>
  Object.values(widgetRegistry);
export const getWidgetDefinition = (
  type: WidgetType,
): WidgetDefinition | undefined => widgetRegistry[type];
