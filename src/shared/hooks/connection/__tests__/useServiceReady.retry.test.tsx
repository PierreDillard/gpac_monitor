import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import connectionsReducer from '../../../store/slices/connectionsSlice';
import { useServiceReady } from '../useServiceReady';
import { gpacService } from '@/services/gpacService';
import { clearAllSessionData } from '@/shared/store/actions/globalActions';

vi.mock('@/services/gpacService', () => ({
  gpacService: { ready: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock('@/shared/store/actions/globalActions', () => ({
  clearAllSessionData: vi.fn(() => ({ type: 'test/clearAllSessionData' })),
}));

const mockUseDataSource = vi.fn();
vi.mock('@/services/dataSource/DataSourceContext', () => ({
  useDataSource: () => mockUseDataSource(),
}));

const renderUseServiceReady = () => {
  const store = configureStore({
    reducer: { connections: connectionsReducer },
  });
  return renderHook(() => useServiceReady(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <Provider store={store}>{children}</Provider>
    ),
  });
};

describe('useServiceReady — retry', () => {
  beforeEach(() => {
    vi.mocked(gpacService.ready).mockClear();
    vi.mocked(clearAllSessionData).mockClear();
  });

  it('clears the session then calls gpacService.ready again', () => {
    mockUseDataSource.mockReturnValue({ mode: 'live' });
    const { result } = renderUseServiceReady();

    act(() => result.current.retry());

    const readyCalls = vi.mocked(gpacService.ready).mock;
    const clearCalls = vi.mocked(clearAllSessionData).mock;
    expect(readyCalls.calls).toHaveLength(2);
    expect(readyCalls.calls[1]).toEqual(['ws://localhost:6363']);
    expect(clearCalls.invocationCallOrder[0]).toBeLessThan(
      readyCalls.invocationCallOrder[1],
    );
  });

  it('does nothing in history mode', () => {
    mockUseDataSource.mockReturnValue({ mode: 'history' });
    const { result } = renderUseServiceReady();

    act(() => result.current.retry());

    expect(clearAllSessionData).not.toHaveBeenCalled();
    expect(gpacService.ready).not.toHaveBeenCalled();
  });
});
