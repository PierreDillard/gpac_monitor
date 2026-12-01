import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useGraphConnection } from '../useGraphConnection';
import { ConnectionStatus } from '@/types/communication/shared';

const { mockDispatch, mockService, mockUseServiceReady, activeConnectionRef } =
  vi.hoisted(() => ({
    mockDispatch: vi.fn(),
    mockService: {
      isConnected: vi.fn(),
      getConnectedAddress: vi.fn(),
      disconnect: vi.fn(),
      connectService: vi.fn(),
    },
    mockUseServiceReady: vi.fn(),
    activeConnectionRef: {
      current: null as {
        id: string;
        address: string;
        status: string;
      } | null,
    },
  }));

vi.mock('@/shared/hooks/redux', () => ({
  useAppDispatch: () => mockDispatch,
  useAppSelector: () => activeConnectionRef.current,
}));

vi.mock('@/shared/hooks/connection/useGpacService', () => ({
  useGpacService: () => mockService,
}));

vi.mock('@/shared/hooks/connection/useServiceReady', () => ({
  useServiceReady: () => mockUseServiceReady(),
}));

vi.mock('@/shared/hooks/data/useDataMode', () => ({
  useDataMode: () => ({ isLive: true }),
}));

const fixedMessage =
  'Start GPAC with -rmt to connect to ws://gpac-a, then click Retry.';

const setActive = (address: string, status: ConnectionStatus) => {
  activeConnectionRef.current = { id: address, address, status };
};

describe('useGraphConnection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockService.connectService.mockResolvedValue(undefined);
    mockService.isConnected.mockReturnValue(true);
    mockService.getConnectedAddress.mockReturnValue('ws://gpac-a');
    setActive('ws://gpac-a', ConnectionStatus.CONNECTED);
  });

  it('opens the initial connection through useServiceReady only', async () => {
    mockService.isConnected.mockReturnValue(false);
    mockService.getConnectedAddress.mockReturnValue(null);
    setActive('ws://gpac-a', ConnectionStatus.CONNECTING);

    renderHook(() => useGraphConnection({ setConnectionError: vi.fn() }));
    await act(async () => {});

    expect(mockUseServiceReady).toHaveBeenCalled();
    expect(mockService.connectService).not.toHaveBeenCalled();
  });

  it('does not disconnect the shared service when the hook unmounts', async () => {
    const { unmount } = renderHook(() =>
      useGraphConnection({ setConnectionError: vi.fn() }),
    );
    await act(async () => {});
    unmount();

    expect(mockService.disconnect).not.toHaveBeenCalled();
  });

  it('does not reconnect when already connected to the active address', async () => {
    renderHook(() => useGraphConnection({ setConnectionError: vi.fn() }));
    await act(async () => {});

    expect(mockService.connectService).not.toHaveBeenCalled();
  });

  it('disconnects then reconnects when the active address changes', async () => {
    setActive('ws://gpac-b', ConnectionStatus.CONNECTED);

    renderHook(() => useGraphConnection({ setConnectionError: vi.fn() }));
    await act(async () => {});

    expect(mockService.disconnect).toHaveBeenCalled();
    expect(mockService.connectService).toHaveBeenCalledWith('ws://gpac-b');
  });

  it('shows the fixed message when the connection status is ERROR', async () => {
    setActive('ws://gpac-a', ConnectionStatus.ERROR);
    const setConnectionError = vi.fn();

    renderHook(() => useGraphConnection({ setConnectionError }));
    await act(async () => {});

    expect(setConnectionError).toHaveBeenCalledWith(fixedMessage);
  });

  it('shows no message when the connection is DISCONNECTED', async () => {
    setActive('ws://gpac-a', ConnectionStatus.DISCONNECTED);
    const setConnectionError = vi.fn();

    renderHook(() => useGraphConnection({ setConnectionError }));
    await act(async () => {});

    expect(setConnectionError).not.toHaveBeenCalled();
  });

  it('shows the fixed message when Retry fails', async () => {
    mockService.connectService.mockRejectedValue(new Error('socket closed'));
    const setConnectionError = vi.fn();

    const { result } = renderHook(() =>
      useGraphConnection({ setConnectionError }),
    );
    await act(async () => {
      result.current.retryConnection();
    });

    expect(setConnectionError).toHaveBeenLastCalledWith(fixedMessage);
  });
});
