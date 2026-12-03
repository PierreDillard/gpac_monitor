export type TransportMessageHandler = (
  connection: GpacTransport,
  dataView: DataView,
) => void;

/**
 * Transport contract GpacService depends on. WebSocketBase (services/ws) is the default
 * implementation; GpacService.getInstance(transport) accepts another, e.g. a fake in tests.
 */
export interface GpacTransport {
  connect(address: string): Promise<void>;
  disconnect(): void;
  isConnected(): boolean;
  send(message: string): void;
  addMessageHandler(
    messageName: string,
    handler: TransportMessageHandler,
  ): void;
  addJsonMessageHandler(handler: TransportMessageHandler): void;
  addConnectHandler(handler: TransportMessageHandler): void;
  addDisconnectHandler(handler: TransportMessageHandler): void;
  addDefaultMessageHandler(handler: TransportMessageHandler): void;
}
