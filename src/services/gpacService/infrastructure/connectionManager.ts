import { GpacTransport } from '../GpacTransport';
import { GpacNotificationHandlers } from '../types';
import { MessageHandlerCallbacks } from './messageHandler/types';

export class ConnectionManager {
  private reconnectTimeout: NodeJS.Timeout | null = null;
  private connectAttempt: Promise<void> | null = null;
  private notificationHandlers: GpacNotificationHandlers = {};
  private address: string | null = null;
  private endOfSession: boolean = false;
  private wasConnected: boolean = false;

  constructor(
    private ws: GpacTransport,
    private storeCallbacks: Pick<
      MessageHandlerCallbacks,
      'onSetLoading' | 'onSetError'
    >,
  ) {}

  public setNotificationHandlers(handlers: GpacNotificationHandlers): void {
    this.notificationHandlers = handlers;
  }

  public setAddress(address: string): void {
    this.address = address;
  }

  public async connect(address?: string): Promise<void> {
    const targetAddress = address || this.address;

    if (!targetAddress) {
      throw new Error('[ConnectionManager] No address provided');
    }

    if (this.connectAttempt) {
      return this.connectAttempt;
    }

    if (this.ws.isConnected()) {
      return;
    }

    this.address = targetAddress;
    this.endOfSession = false; // Reset flag for new connection
    this.storeCallbacks.onSetLoading(true);
    this.connectAttempt = this.ws.connect(targetAddress);

    try {
      await this.connectAttempt;
      this.notificationHandlers.onConnectionStatus?.(true);
      this.onConnectionSuccess();
    } catch (error) {
      this.connectAttempt = null;
      this.storeCallbacks.onSetLoading(false);
      throw error;
    }
  }

  public disconnect(): void {
    this.cleanup();
    this.ws.disconnect();
  }

  public isConnected(): boolean {
    return this.ws.isConnected();
  }

  public handleDisconnect(): void {
    console.log(
      '[ConnectionManager] Connection lost - no automatic reconnection',
    );
    this.cleanup();

    // Only show error if it's NOT a normal end of session
    if (this.wasConnected && !this.endOfSession) {
      this.storeCallbacks.onSetError('Connection to GPAC server lost');
    } else {
      this.storeCallbacks.onSetError(null);
    }

    // Reset flag for next connection
    this.endOfSession = false;
    this.wasConnected = false;
  }

  private onConnectionSuccess(): void {
    this.connectAttempt = null;
    this.wasConnected = true;
    this.storeCallbacks.onSetError(null);
  }

  /** Clears the pending connection attempt; no automatic reconnection exists */
  public stopReconnection(): void {
    this.cleanup();
  }

  /** Mark session as ended normally (to avoid showing error on disconnect) */
  public markEndOfSession(): void {
    this.endOfSession = true;
  }

  private cleanup(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    this.connectAttempt = null;
  }
}
