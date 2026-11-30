import { SubscriptionLifecycle } from '@/services/utils/SubscriptionLifecycle';
import {
  GpacLogEntry,
  GpacLogConfig,
  GpacLogConfigString,
} from '@/types/domain/gpac/log-types';
import { MessageHandlerDependencies, MessageHandlerCallbacks } from './types';

export class LogHandler {
  constructor(
    private dependencies: MessageHandlerDependencies,
    private isLoaded: () => boolean,
    private callbacks?: MessageHandlerCallbacks,
  ) {}

  private lifecycle = new SubscriptionLifecycle();
  private isSubscribed = false;

  private ensureLoaded(): void {
    if (!this.isLoaded()) {
      throw new Error('Service not loaded');
    }
  }

  public async subscribeToLogs(
    logLevel: GpacLogConfig = 'all@quiet',
  ): Promise<void> {
    this.ensureLoaded();
    if (this.isSubscribed) return;
    return this.lifecycle.subscribe(undefined, async () => {
      await this.dependencies.send({
        type: 'subscribe_logs',
        logLevel,
      });
      this.isSubscribed = true;
      this.callbacks?.onLogSubscriptionChange?.(true);
    });
  }

  public async updateLogLevel(logLevel: GpacLogConfigString): Promise<void> {
    this.ensureLoaded();
    await this.dependencies.send({
      type: 'update_log_level',
      logLevel,
    });
  }

  public handleLogBatch(logs: GpacLogEntry[]): void {
    if (this.callbacks?.onLogsUpdate) {
      this.callbacks.onLogsUpdate(logs);
    }
  }

  public cleanup(): void {
    this.lifecycle.cleanup();
    this.isSubscribed = false;
    this.callbacks?.onLogSubscriptionChange?.(false);
  }
}
