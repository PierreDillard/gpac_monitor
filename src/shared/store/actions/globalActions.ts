import { createAction } from '@reduxjs/toolkit';
import { GraphFilterData } from '@/types/domain/gpac';
import { clearGraph } from '../slices/graphSlice';
import { clearSessionDetails } from '../slices/sessionDetailsSlice';
import { clearFilterPids } from '../slices/sessionStatsSlice';
import { clearFilterArgs } from '../slices/filterArgumentSlice';
import type { AppDispatch } from '../index';

export const filtersUpdated = createAction<GraphFilterData[]>(
  'graph/filtersUpdated',
);

/**
 * Clears the session graph, session details, stored filter PIDs and cached
 * filter arguments.
 */
export const clearAllSessionData = () => (dispatch: AppDispatch) => {
  dispatch(clearGraph());
  dispatch(clearSessionDetails());
  dispatch(clearFilterPids());
  dispatch(clearFilterArgs());
};
