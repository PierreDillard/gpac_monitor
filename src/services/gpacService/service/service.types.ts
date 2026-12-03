import { GpacTransport } from '../GpacTransport';
import { ConnectionStatus } from '../../../types/communication/shared';
import { GpacNotificationHandlers } from '../types';
import { ConnectionManager } from '../infrastructure/connectionManager';
import { BaseMessageHandler } from '../infrastructure/messageHandler/baseMessageHandler';
import { FilterSubscriptionsStore } from '../monitored-filter/FilterSubscriptionStore';

/** Internal state for GpacService */
export interface GpacServiceState {
  ws: GpacTransport;
  connectionManager: ConnectionManager;
  messageHandler: BaseMessageHandler;
  notificationHandlers: GpacNotificationHandlers;
  filterSubscriptionsStore: FilterSubscriptionsStore;
  isLoaded: boolean;
  readyPromise: Promise<void> | null;
}

/** Optional callbacks that GpacService passes to its initialization helpers. */
export interface GpacServiceCallbacks {
  onConnectionStatusChange?: (status: ConnectionStatus) => void;
}
