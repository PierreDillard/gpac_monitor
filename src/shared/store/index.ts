import { configureStore } from '@reduxjs/toolkit';
import graphReducer from './slices/graphSlice';
import widgetsReducer, {
  widgetsListenerMiddleware,
} from './slices/widgetsSlice';
import filterArgumentSlice from './slices/filterArgumentSlice';
import sessionStatsReducer from './slices/sessionStatsSlice';
import logsReducer from './slices/logsSlice';
import layoutReducer from './slices/layoutSlice';
import monitoredFilterReducer from './slices/monitoredFilterSlice';
import connectionsReducer, {
  connectionsListenerMiddleware,
} from './slices/connectionsSlice';
import './slices/connectionsReloadListener';
import sessionDetailsReducer from './slices/sessionDetailsSlice';
import monitorConfigReducer, {
  monitorConfigListenerMiddleware,
} from './slices/monitorConfigSlice';

export const store = configureStore({
  reducer: {
    graph: graphReducer,
    filterArgument: filterArgumentSlice,
    logs: logsReducer,
    widgets: widgetsReducer,
    sessionStats: sessionStatsReducer,
    sessionDetails: sessionDetailsReducer,
    layout: layoutReducer,
    monitoredFilter: monitoredFilterReducer,
    connections: connectionsReducer,
    monitorConfig: monitorConfigReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        // Ignore these action types
        ignoredActions: ['graph/updateNodeData'],
      },
    })
      .prepend(connectionsListenerMiddleware.middleware)
      .prepend(monitorConfigListenerMiddleware.middleware)
      .prepend(widgetsListenerMiddleware.middleware),
});
export type AppDispatch = typeof store.dispatch;
export type RootState = ReturnType<typeof store.getState>;
