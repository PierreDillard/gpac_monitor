import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import connectionsReducer, {
  updateConnectionStatus,
} from '../../../store/slices/connectionsSlice';
import { useServiceReady } from '../useServiceReady';
import { gpacService } from '@/services/gpacService';
import { ConnectionStatus } from '@/types/communication/shared';

vi.mock('@/services/gpacService', () => ({
  gpacService: { ready: vi.fn().mockResolvedValue(undefined) },
}));

const mockUseDataSource = vi.fn();
vi.mock('@/services/dataSource/DataSourceContext', () => ({
  useDataSource: () => mockUseDataSource(),
}));

const makeStore = () =>
  configureStore({ reducer: { connections: connectionsReducer } });

const makeWrapper =
  (store: ReturnType<typeof makeStore>) =>
  ({ children }: { children: React.ReactNode }) => (
    <Provider store={store}>{children}</Provider>
  );

const setStatus = (
  store: ReturnType<typeof makeStore>,
  status: ConnectionStatus,
) => {
  act(() => {
    store.dispatch(updateConnectionStatus({ id: 'default', status }));
  });
};

describe('useServiceReady — history mode must never open the live WS', () => {
  beforeEach(() => {
    vi.mocked(gpacService.ready).mockClear();
  });

  it('does not call gpacService.ready in history mode', () => {
    mockUseDataSource.mockReturnValue({ mode: 'history' });
    const store = makeStore();
    const { result } = renderHook(() => useServiceReady(), {
      wrapper: makeWrapper(store),
    });
    setStatus(store, ConnectionStatus.CONNECTED);

    expect(gpacService.ready).not.toHaveBeenCalled();
    expect(result.current.isReady).toBe(false);
  });

  it('calls gpacService.ready with the active address in live mode', () => {
    mockUseDataSource.mockReturnValue({ mode: 'live' });
    const store = makeStore();
    const { result } = renderHook(() => useServiceReady(), {
      wrapper: makeWrapper(store),
    });

    expect(gpacService.ready).toHaveBeenCalledWith('ws://localhost:6363');
    expect(result.current.isReady).toBe(false);

    setStatus(store, ConnectionStatus.CONNECTED);
    expect(result.current.isReady).toBe(true);
  });
});

describe('useServiceReady — WS disconnect invalidates readiness', () => {
  beforeEach(() => {
    vi.mocked(gpacService.ready).mockClear();
    mockUseDataSource.mockReturnValue({ mode: 'live' });
  });

  it('returns to not ready when the active connection disconnects', () => {
    const store = makeStore();
    const { result } = renderHook(() => useServiceReady(), {
      wrapper: makeWrapper(store),
    });
    setStatus(store, ConnectionStatus.CONNECTED);
    expect(result.current.isReady).toBe(true);

    setStatus(store, ConnectionStatus.DISCONNECTED);
    expect(result.current.isReady).toBe(false);
  });

  it('does not call gpacService.ready again after a disconnect', () => {
    const store = makeStore();
    renderHook(() => useServiceReady(), { wrapper: makeWrapper(store) });
    setStatus(store, ConnectionStatus.CONNECTED);
    setStatus(store, ConnectionStatus.DISCONNECTED);

    expect(gpacService.ready).toHaveBeenCalledTimes(1);
  });
});

describe('useServiceReady — a failed check does not block readiness', () => {
  beforeEach(() => {
    vi.mocked(gpacService.ready).mockClear();
    mockUseDataSource.mockReturnValue({ mode: 'live' });
  });

  it('becomes ready after a failed check once the connection opens', async () => {
    vi.mocked(gpacService.ready).mockRejectedValueOnce(new Error('refused'));
    const store = makeStore();
    const { result } = renderHook(() => useServiceReady(), {
      wrapper: makeWrapper(store),
    });
    await waitFor(() => expect(gpacService.ready).toHaveBeenCalledTimes(1));
    expect(result.current.isReady).toBe(false);

    setStatus(store, ConnectionStatus.CONNECTED);
    expect(result.current.isReady).toBe(true);
  });
});
