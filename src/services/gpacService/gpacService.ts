import { WebSocketBase } from '../ws/WebSocketBase';
import { GpacTransport } from './GpacTransport';
import {
  GpacMessage,
  ConnectionStatus,
} from '../../types/communication/shared';
import { GpacNotificationHandlers } from './types';
import { ConnectionManager } from './infrastructure/connectionManager';
import { BaseMessageHandler } from './infrastructure/messageHandler/baseMessageHandler';
import type {
  PreviewEntry,
  PreviewSource,
} from './infrastructure/messageHandler/preview/previewHandler';
import { createStoreCallbacks } from './liveAdapter/storeIntegration';
import { SubscriptionConfig } from '@/types/communication/subscription';
import { FilterSubscriptionsStore } from './monitored-filter/FilterSubscriptionStore';

// Import modular methods
import {
  GpacServiceState,
  GpacServiceCallbacks,
} from './service/service.types';
import { initializationMethods } from './service/service.initialization';
import { connectionMethods } from './service/service.connection';
import { messagingMethods } from './service/service.messaging';
import { filterMethods } from './service/service.filters';
import { subscriptionMethods } from './service/service.subscriptions';

export class GpacService {
  // ============================================================================
  // SINGLETON
  // ============================================================================
  private static instance: GpacService | null = null;

  // ============================================================================
  // STATE
  // ============================================================================
  private state: GpacServiceState;
  private callbacks: GpacServiceCallbacks = {
    onConnectionStatusChange: (status) =>
      this.onConnectionStatusChange?.(status),
  };

  public onConnectionStatusChange?: (status: ConnectionStatus) => void;

  // ============================================================================
  // INITIALIZATION
  // ============================================================================
  private constructor(transport: GpacTransport = new WebSocketBase()) {
    const ws = transport;
    const storeCallbacks = createStoreCallbacks();
    const connectionManager = new ConnectionManager(ws, storeCallbacks);
    const filterSubscriptionsStore = new FilterSubscriptionsStore();

    const dependencies = {
      isConnected: () => this.isConnected(),
      send: (message: GpacMessage) => this.send(message),
      stopReconnection: () => connectionManager.stopReconnection(),
      markEndOfSession: () => connectionManager.markEndOfSession(),
    };

    const messageHandler = new BaseMessageHandler(
      {},
      storeCallbacks,
      dependencies,
    );

    this.state = {
      ws,
      connectionManager,
      messageHandler,
      notificationHandlers: {},
      filterSubscriptionsStore,
      isLoaded: false,
      readyPromise: null,
    };

    initializationMethods.setupWebSocketHandlers(
      this.state,
      this.callbacks,
      (msg) => this.sendMessage(msg),
      () => this.state.connectionManager.handleDisconnect(),
    );
  }

  public static getInstance(transport?: GpacTransport): GpacService {
    if (!GpacService.instance) {
      GpacService.instance = new GpacService(transport);
    }
    return GpacService.instance;
  }

  public async load(address: string): Promise<boolean> {
    return initializationMethods.load(this.state, this.callbacks, address, () =>
      this.isConnected(),
    );
  }

  // ============================================================================
  // CONNECTION MANAGEMENT
  // ============================================================================
  public async connect(address: string): Promise<void> {
    return connectionMethods.connect(this.state, address);
  }

  public disconnect(): void {
    initializationMethods.disconnect(this.state);
  }

  public isConnected(): boolean {
    return connectionMethods.isConnected(this.state);
  }

  public isLoaded(): boolean {
    return connectionMethods.isLoaded(this.state);
  }

  public ready(address: string): Promise<void> {
    return connectionMethods.ready(this.state, address, (addr) =>
      this.load(addr),
    );
  }

  // ============================================================================
  // MESSAGE HANDLING
  // ============================================================================
  public send(message: GpacMessage): Promise<void> {
    return messagingMethods.send(this.state, message);
  }

  public sendMessage(message: GpacMessage): void {
    messagingMethods.sendMessage(this.state, message);
  }

  public setNotificationHandlers(handlers: GpacNotificationHandlers): void {
    messagingMethods.setNotificationHandlers(this.state, handlers);
  }

  // ============================================================================
  // FILTER OPERATIONS
  // ============================================================================
  public async updateFilterArg(
    idx: number,
    name: string,
    argName: string,
    newValue: string | number | boolean | null,
  ): Promise<void> {
    return filterMethods.updateFilterArg(
      this.state,
      idx,
      name,
      argName,
      newValue,
      () => this.isLoaded(),
    );
  }

  public getFilterArgsHandler() {
    return filterMethods.getFilterArgsHandler(this.state);
  }

  public get filterSubscriptions() {
    return filterMethods.getFilterSubscriptions(this.state);
  }

  public async getCommandLine(): Promise<string | null> {
    return filterMethods.getCommandLine(this.state, () => this.isLoaded());
  }
  public requestPidPreview(
    filterIdx: number,
    pidIdx: number,
    direction: 'input' | 'output',
    filterName: string,
    source: PreviewSource,
  ): PreviewEntry {
    return this.state.messageHandler
      .getPreviewHandler()
      .requestPreview(filterIdx, pidIdx, direction, filterName, source);
  }

  public releasePidPreview(preview: PreviewEntry): void {
    this.state.messageHandler.getPreviewHandler().releasePreview(preview);
  }

  // ============================================================================
  // LOGS
  // ============================================================================
  public get logs() {
    return subscriptionMethods.getLogs(this.state);
  }

  // ============================================================================
  // SUBSCRIPTIONS
  // ============================================================================
  public async subscribe(config: SubscriptionConfig): Promise<() => void> {
    return subscriptionMethods.subscribe(this.state, config, () =>
      this.isLoaded(),
    );
  }
}

export const gpacService = GpacService.getInstance();
