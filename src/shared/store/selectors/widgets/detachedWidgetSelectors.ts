import { createSelector } from '@reduxjs/toolkit';
import { RootState } from '../../slices/widgetsSlice';
import { WidgetType } from '@/types/ui/widget';

/**
 * Base selector for active widgets
 */
const selectActiveWidgets = (state: RootState) => state.widgets.activeWidgets;

/**
 * Get all detached FILTERSESSION widgets with their filter indices
 */
export const selectAllDetachedWidgets = createSelector(
  [selectActiveWidgets],
  (activeWidgets) => {
    return activeWidgets.filter(
      (w) => w.type === WidgetType.FILTERSESSION && w.isDetached === true,
    );
  },
);
