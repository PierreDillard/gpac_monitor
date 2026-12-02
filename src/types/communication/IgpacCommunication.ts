import { IGpacMessageHandler } from './IGpacMessageHandler';
import { GpacMessage, ConnectionStatus } from './shared';

export type { GpacMessage } from './shared';
export { ConnectionStatus } from './shared';

/**
 * Core interface for GPAC communication implementations.
 * Provides contract for WebSocket and future communication channels.
 */
export interface IGpacCommunication {
  /**
   * Initiates connection with GPAC service.
   * @param address - WebSocket address to connect to
   * @returns Promise that rejects if the connection attempt fails
   */
  connect(address: string): Promise<void>;

  /**
   * Gracefully terminates connection.
   * Cleans up resources and event listeners.
   */
  disconnect(): void;

  /**
   * Sends message to GPAC service.
   * @param message - Formatted GPAC message
   * @throws {Error} When the WebSocket is not connected (GpacService rejects its promise instead)
   */
  send(message: GpacMessage): void;

  /**
   * Registers a message handler that receives every incoming message.
   * @param handler - Message handler implementation
   * @returns Cleanup function for handler removal
   */
  registerHandler(handler: IGpacMessageHandler): () => void;

  /**
   * Removes specific message handler.
   * @param handler - Previously registered handler
   */
  unregisterHandler(handler: IGpacMessageHandler): void;

  /**
   * Queries current connection status.
   * @returns Current connection state
   */
  getStatus(): ConnectionStatus;

  /**
   * Verifies active connection state.
   * @returns Boolean indicating connection status
   */
  isConnected(): boolean;
}
