import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import monitoredFilterReducer, {
  addCombinedNetworkPoint,
} from '../../../../../../../shared/store/slices/monitoredFilterSlice';
import { useFilterPerformanceChartData } from '../useFilterPerformanceChartData';

const makeStore = () =>
  configureStore({ reducer: { monitoredFilter: monitoredFilterReducer } });

const makeWrapper =
  (store: ReturnType<typeof makeStore>) =>
  ({ children }: { children: React.ReactNode }) => (
    <Provider store={store}>{children}</Provider>
  );

const addPoint = (
  store: ReturnType<typeof makeStore>,
  filterId: string,
  sessionTimeUs: number,
) =>
  store.dispatch(
    addCombinedNetworkPoint({
      filterId,
      outband: { sessionTimeUs, value: 100 },
      inband: { sessionTimeUs, value: 200 },
      lastTaskTime: { sessionTimeUs, value: 50 },
    }),
  );

describe('useFilterPerformanceChartData', () => {
  it('keeps the time axis when every curve is hidden', () => {
    const store = makeStore();
    addPoint(store, '0', 1_000_000);
    addPoint(store, '0', 2_000_000);
    const hidden = { outband: false, inband: false, lastTaskTime: false };
    const { result } = renderHook(
      () => useFilterPerformanceChartData('0', hidden, Infinity),
      { wrapper: makeWrapper(store) },
    );
    expect(result.current.data).toEqual([[1_000_000, 2_000_000]]);
  });

  it('keeps the same data when another filter gets a point', () => {
    const store = makeStore();
    addPoint(store, '0', 1_000_000);
    const shown = { outband: true, inband: true, lastTaskTime: true };
    const { result } = renderHook(
      () => useFilterPerformanceChartData('0', shown, Infinity),
      { wrapper: makeWrapper(store) },
    );
    const dataBefore = result.current.data;
    void act(() => {
      addPoint(store, '1', 2_000_000);
    });
    expect(result.current.data).toBe(dataBefore);
  });
});
