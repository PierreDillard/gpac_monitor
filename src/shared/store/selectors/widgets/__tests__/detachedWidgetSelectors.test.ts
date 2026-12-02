import { describe, it, expect } from 'vitest';
import { selectAllDetachedWidgets } from '../detachedWidgetSelectors';
import { RootState } from '../../../slices/widgetsSlice';
import { WidgetType } from '@/types/ui/widget';
import { Widget } from '@/types/ui/widget';

const createMockWidget = (overrides?: Partial<Widget>): Widget => ({
  id: 'widget-1',
  type: WidgetType.FILTERSESSION,
  title: 'Filter 1',
  x: 0,
  y: 0,
  w: 6,
  h: 6,
  ...overrides,
});

const createMockState = (activeWidgets: Widget[]): RootState => ({
  widgets: {
    activeWidgets,
    configs: {},
    savedLayouts: {},
    selectedNode: null,
  },
});

describe('detachedWidgetSelectors', () => {
  describe('selectAllDetachedWidgets', () => {
    it('should return all detached widgets', () => {
      const detachedWidget1 = createMockWidget({
        id: 'widget-1',
        isDetached: true,
        detachedFilterIdx: 0,
      });
      const detachedWidget2 = createMockWidget({
        id: 'widget-2',
        isDetached: true,
        detachedFilterIdx: 1,
      });
      const normalWidget = createMockWidget({
        id: 'widget-3',
        isDetached: false,
      });

      const widgets = [detachedWidget1, normalWidget, detachedWidget2];
      const state = createMockState(widgets);

      const result = selectAllDetachedWidgets(state);
      expect(result).toHaveLength(2);
      expect(result).toContainEqual(detachedWidget1);
      expect(result).toContainEqual(detachedWidget2);
      expect(result).not.toContainEqual(normalWidget);
    });

    it('should return empty array when no detached widgets exist', () => {
      const widgets = [
        createMockWidget({ isDetached: false }),
        createMockWidget({ isDetached: false }),
      ];
      const state = createMockState(widgets);

      const result = selectAllDetachedWidgets(state);
      expect(result).toHaveLength(0);
    });

    it('should return empty array for empty widget list', () => {
      const state = createMockState([]);

      const result = selectAllDetachedWidgets(state);
      expect(result).toHaveLength(0);
    });
  });
});
