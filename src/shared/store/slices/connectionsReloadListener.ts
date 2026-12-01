import { isAnyOf } from '@reduxjs/toolkit';
import type { RootState } from '../index';
import { selectActiveConnection } from '../selectors/header/connectionsSelectors';
import {
  connectionsListenerMiddleware,
  removeConnection,
  setActiveConnection,
  updateConnection,
} from './connectionsSlice';

// The store holds a single session: a new address starts from an empty store.
connectionsListenerMiddleware.startListening({
  matcher: isAnyOf(setActiveConnection, updateConnection, removeConnection),
  effect: (_, api) => {
    const previousAddress = selectActiveConnection(
      api.getOriginalState() as RootState,
    )?.address;
    const nextAddress = selectActiveConnection(
      api.getState() as RootState,
    )?.address;
    if (previousAddress !== nextAddress) {
      window.location.reload();
    }
  },
});
