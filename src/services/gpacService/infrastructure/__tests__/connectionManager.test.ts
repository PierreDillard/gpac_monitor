import { describe, it, expect, vi } from 'vitest';
import { ConnectionManager } from '../connectionManager';
import { GpacTransport } from '../../GpacTransport';

const createTransport = (connectResult: Promise<void>): GpacTransport => ({
  connect: () => connectResult,
  disconnect: () => {},
  isConnected: () => false,
  send: () => {},
  addMessageHandler: () => {},
  addJsonMessageHandler: () => {},
  addConnectHandler: () => {},
  addDisconnectHandler: () => {},
  addDefaultMessageHandler: () => {},
});

const createStoreCallbackSpies = () => ({
  onSetLoading: vi.fn(),
  onSetError: vi.fn(),
});

describe('ConnectionManager', () => {
  it('emits no notification and no error when the connection never opened', async () => {
    const storeCallbacks = createStoreCallbackSpies();
    const manager = new ConnectionManager(
      createTransport(Promise.reject(new Error('refused'))),
      storeCallbacks,
    );
    const onError = vi.fn();
    const onConnectionStatus = vi.fn();
    manager.setNotificationHandlers({ onError, onConnectionStatus });

    await expect(manager.connect('ws://localhost:6363')).rejects.toThrow(
      'refused',
    );
    manager.handleDisconnect();

    expect(onError).not.toHaveBeenCalled();
    expect(onConnectionStatus).not.toHaveBeenCalled();
    expect(storeCallbacks.onSetError).not.toHaveBeenCalledWith(
      'Connection to GPAC server lost',
    );
    expect(storeCallbacks.onSetError).toHaveBeenLastCalledWith(null);
  });

  it('rejects every concurrent caller when the connection fails', async () => {
    const manager = new ConnectionManager(
      createTransport(Promise.reject(new Error('refused'))),
      createStoreCallbackSpies(),
    );

    const firstAttempt = manager.connect('ws://localhost:6363');
    const secondAttempt = manager.connect('ws://localhost:6363');

    await expect(firstAttempt).rejects.toThrow('refused');
    await expect(secondAttempt).rejects.toThrow('refused');
  });

  it('reports a lost connection after it was established', async () => {
    const storeCallbacks = createStoreCallbackSpies();
    const manager = new ConnectionManager(
      createTransport(Promise.resolve()),
      storeCallbacks,
    );

    await manager.connect('ws://localhost:6363');
    manager.handleDisconnect();

    expect(storeCallbacks.onSetError).toHaveBeenLastCalledWith(
      'Connection to GPAC server lost',
    );
  });

  it('reports no error when an established session ends normally', async () => {
    const storeCallbacks = createStoreCallbackSpies();
    const manager = new ConnectionManager(
      createTransport(Promise.resolve()),
      storeCallbacks,
    );

    await manager.connect('ws://localhost:6363');
    manager.markEndOfSession();
    manager.handleDisconnect();

    expect(storeCallbacks.onSetError).toHaveBeenLastCalledWith(null);
  });
});
