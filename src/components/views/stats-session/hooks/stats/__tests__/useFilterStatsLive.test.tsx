import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import monitoredFilterReducer, {
  setLiveFilterStats,
} from '@/shared/store/slices/monitoredFilterSlice';
import type { MonitoredFilterStats } from '@/types/domain/gpac/model';
import { useFilterStatsLive } from '../useFilterStatsLive';

const service = vi.hoisted(() => ({ subscribe: vi.fn() }));
vi.mock('@/services/gpacService', () => ({ gpacService: service }));

const serviceReady = vi.hoisted(() => ({ isReady: true }));
vi.mock('@/shared/hooks/connection/useServiceReady', () => ({
  useServiceReady: () => ({ isReady: serviceReady.isReady, retry: vi.fn() }),
}));

const createStats = (filterIdx: number, bytesDone = 0): MonitoredFilterStats => ({
  idx: filterIdx,
  status: '',
  bytes_done: bytesDone,
  bytes_sent: 0,
  pck_sent: 0,
  pck_done: 0,
  time: 0,
  nb_ipid: 0,
  nb_opid: 0,
});

const makeStore = () =>
  configureStore({ reducer: { monitoredFilter: monitoredFilterReducer } });

const renderLiveHook = (store: ReturnType<typeof makeStore>, filterIdx: number) =>
  renderHook(({ filterIdx }) => useFilterStatsLive(filterIdx), {
    initialProps: { filterIdx },
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <Provider store={store}>{children}</Provider>
    ),
  });

beforeEach(() => {
  service.subscribe.mockReset();
  serviceReady.isReady = true;
});

describe('useFilterStatsLive', () => {
  it('subscribes once the service becomes ready after mount', async () => {
    service.subscribe.mockResolvedValue(vi.fn());
    serviceReady.isReady = false;
    const { rerender } = renderLiveHook(makeStore(), 3);
    expect(service.subscribe).not.toHaveBeenCalled();

    serviceReady.isReady = true;
    rerender({ filterIdx: 3 });
    await waitFor(() => expect(service.subscribe).toHaveBeenCalledTimes(1));
    expect(service.subscribe.mock.calls[0][0]).toMatchObject({ filterIdx: 3 });
  });

  it('stops loading when the subscription fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    service.subscribe.mockRejectedValue(new Error('not connected'));
    const { result } = renderLiveHook(makeStore(), 3);
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
  });

  it('reads its own filter stats from the store and releases subscriptions', async () => {
    const cleanupPrevious = vi.fn();
    const cleanupNext = vi.fn();
    service.subscribe.mockImplementation(async (config) =>
      config.filterIdx === 3 ? cleanupPrevious : cleanupNext,
    );
    const store = makeStore();
    const { result, rerender, unmount } = renderLiveHook(store, 3);
    await waitFor(() => expect(service.subscribe).toHaveBeenCalledTimes(1));
    expect(result.current.stats).toBeNull();

    act(() => {
      store.dispatch(setLiveFilterStats(createStats(3, 100)));
      store.dispatch(setLiveFilterStats(createStats(7, 200)));
    });
    expect(result.current.stats?.bytes_done).toBe(100);

    rerender({ filterIdx: 7 });
    await waitFor(() => expect(service.subscribe).toHaveBeenCalledTimes(2));
    expect(cleanupPrevious).toHaveBeenCalledTimes(1);
    expect(result.current.stats?.bytes_done).toBe(200);

    unmount();
    expect(cleanupNext).toHaveBeenCalledTimes(1);
  });

  it('cleans a subscription that resolves after switching filter or removing the panel', async () => {
    let resolvePrevious!: (cleanup: () => void) => void;
    let resolveNext!: (cleanup: () => void) => void;
    service.subscribe
      .mockReturnValueOnce(
        new Promise<() => void>((resolve) => {
          resolvePrevious = resolve;
        }),
      )
      .mockReturnValueOnce(
        new Promise<() => void>((resolve) => {
          resolveNext = resolve;
        }),
      );
    const cleanupPrevious = vi.fn();
    const cleanupNext = vi.fn();
    const { rerender, unmount } = renderLiveHook(makeStore(), 3);
    rerender({ filterIdx: 7 });
    await act(async () => {
      resolvePrevious(cleanupPrevious);
    });
    expect(cleanupPrevious).toHaveBeenCalledTimes(1);
    unmount();
    await act(async () => {
      resolveNext(cleanupNext);
    });
    expect(cleanupNext).toHaveBeenCalledTimes(1);
  });
});
