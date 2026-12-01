import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useGraphConnectionError } from '../useGraphConnectionError';
import { ConnectionStatus } from '@/types/communication/shared';

const { mockRetry, activeConnectionRef, dataModeRef } = vi.hoisted(() => ({
  mockRetry: vi.fn(),
  activeConnectionRef: {
    current: null as { address: string; status: string } | null,
  },
  dataModeRef: { current: { isLive: true } },
}));

vi.mock('@/shared/hooks/redux', () => ({
  useAppSelector: () => activeConnectionRef.current,
}));

vi.mock('@/shared/hooks/connection/useServiceReady', () => ({
  useServiceReady: () => ({ isReady: false, retry: mockRetry }),
}));

vi.mock('@/shared/hooks/data/useDataMode', () => ({
  useDataMode: () => dataModeRef.current,
}));

const setActive = (status: ConnectionStatus) => {
  activeConnectionRef.current = { address: 'ws://gpac-a', status };
};

const renderError = () => renderHook(() => useGraphConnectionError()).result;

describe('useGraphConnectionError', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dataModeRef.current = { isLive: true };
    setActive(ConnectionStatus.CONNECTED);
  });

  it('shows the fixed message when the connection status is ERROR', () => {
    setActive(ConnectionStatus.ERROR);

    expect(renderError().current.connectionError).toBe(
      'Start GPAC with -rmt to connect to ws://gpac-a, then click Retry.',
    );
  });

  it('shows no message when the connection is DISCONNECTED', () => {
    setActive(ConnectionStatus.DISCONNECTED);

    expect(renderError().current.connectionError).toBeNull();
  });

  it('asks for a connection when none is active', () => {
    activeConnectionRef.current = null;

    expect(renderError().current.connectionError).toBe(
      'No active connection selected',
    );
  });

  it('shows no message in history mode', () => {
    dataModeRef.current = { isLive: false };
    setActive(ConnectionStatus.ERROR);

    expect(renderError().current.connectionError).toBeNull();
  });

  it('retries through useServiceReady', () => {
    renderError().current.retryConnection();

    expect(mockRetry).toHaveBeenCalledTimes(1);
  });
});
