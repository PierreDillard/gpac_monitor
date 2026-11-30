import { describe, it, expect, vi } from 'vitest';
import { LogHandler } from '../logHandler';
import type { MessageHandlerDependencies } from '../types';
import type { GpacLogEntry } from '@/types/domain/gpac/log-types';

function makeDependencies(): MessageHandlerDependencies {
  return {
    isConnected: vi.fn(() => true),
    send: vi.fn().mockResolvedValue(undefined),
    stopReconnection: vi.fn(),
    markEndOfSession: vi.fn(),
  };
}

describe('LogHandler', () => {
  it('subscribeToLogs sends a subscribe_logs message and notifies onLogSubscriptionChange', async () => {
    const dependencies = makeDependencies();
    const onLogSubscriptionChange = vi.fn();
    const handler = new LogHandler(dependencies, () => true, {
      onLogSubscriptionChange,
    } as any);

    await handler.subscribeToLogs('all@warning');

    expect(dependencies.send).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'subscribe_logs',
        logLevel: 'all@warning',
      }),
    );
    expect(onLogSubscriptionChange).toHaveBeenCalledWith(true);
  });

  it('sends subscribe_logs once per connection and again after a disconnect cleanup', async () => {
    const dependencies = makeDependencies();
    const onLogSubscriptionChange = vi.fn();
    const handler = new LogHandler(dependencies, () => true, {
      onLogSubscriptionChange,
    } as any);
    const subscribeLogsCalls = () =>
      (dependencies.send as any).mock.calls.filter(
        ([message]: [{ type: string }]) => message.type === 'subscribe_logs',
      ).length;

    await handler.subscribeToLogs('all@warning');
    await handler.subscribeToLogs('all@warning');
    expect(subscribeLogsCalls()).toBe(1);

    handler.cleanup();
    expect(onLogSubscriptionChange).toHaveBeenLastCalledWith(false);

    await handler.subscribeToLogs('all@warning');
    expect(subscribeLogsCalls()).toBe(2);
  });

  it('handleLogBatch forwards the batch to onLogsUpdate untouched', () => {
    const dependencies = makeDependencies();
    const onLogsUpdate = vi.fn();
    const handler = new LogHandler(dependencies, () => true, {
      onLogsUpdate,
    } as any);
    const logs: GpacLogEntry[] = [
      { timestamp: 1000, tool: 'core', level: 2, message: 'hi' },
    ];

    handler.handleLogBatch(logs);

    expect(onLogsUpdate).toHaveBeenCalledWith(logs);
  });
});
