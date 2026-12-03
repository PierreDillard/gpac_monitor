import { GpacTransport } from '../../ws/GpacTransport';
import { ConnectionStatus } from '../../../types/communication/IgpacCommunication';
import { GpacNotificationHandlers } from '../types';
import { ConnectionManager } from '../infrastructure/connectionManager';
import { BaseMessageHandler } from '../infrastructure/messageHandler/baseMessageHandler';
import { GpacCoreService } from '../core/gpacCore';
import { FilterSubscriptionsStore } from '../monitored-filter/FilterSubscriptionStore';

/** Internal state for GpacService */
export interface GpacServiceState {
  ws: GpacTransport;
  coreService: GpacCoreService;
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
