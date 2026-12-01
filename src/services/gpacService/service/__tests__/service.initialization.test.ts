import { describe, expect, it, vi } from 'vitest';
import { initializationMethods } from '../service.initialization';
import type { GpacServiceState } from '../service.types';
import { ConnectionStatus } from '@/types/communication/shared';

const setupWithClose = (isLoaded: boolean) => {
  let closeSocket = () => {};
  const state = {
    isLoaded,
    readyPromise: null,
    ws: {
      addConnectHandler: vi.fn(),
      addJsonMessageHandler: vi.fn(),
      addDefaultMessageHandler: vi.fn(),
      addMessageHandler: vi.fn(),
      addDisconnectHandler: (handler: () => void) => {
        closeSocket = handler;
      },
    },
    messageHandler: {
      handleJsonMessage: vi.fn(),
      handleDefaultMessage: vi.fn(),
      cleanup: vi.fn(),
    },
  } as unknown as GpacServiceState;
  const onConnectionStatusChange = vi.fn();
  initializationMethods.setupWebSocketHandlers(
    state,
    { onConnectionStatusChange },
    vi.fn(),
    vi.fn(),
  );
  return { closeSocket, onConnectionStatusChange };
};

describe('initializationMethods — socket close status', () => {
  it('keeps the ERROR status when a socket closes without having connected', () => {
    const { closeSocket, onConnectionStatusChange } = setupWithClose(false);

    closeSocket();

    expect(onConnectionStatusChange).not.toHaveBeenCalled();
  });

  it('reports DISCONNECTED when an established connection closes', () => {
    const { closeSocket, onConnectionStatusChange } = setupWithClose(true);

    closeSocket();

    expect(onConnectionStatusChange).toHaveBeenCalledWith(
      ConnectionStatus.DISCONNECTED,
    );
  });
});
