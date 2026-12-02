import { ConnectionStatus, GpacCommunicationError } from './shared';
import type { IncomingWsMessage } from '@/services/ws/types';

/**
 * Handler interface for GPAC communication events.
 * Implements Observer pattern for WebSocket message processing.
 */
export interface IGpacMessageHandler {
  /**
   * Processes incoming GPAC messages
   * @param message Typed GPAC message
   */
  onMessage(message: IncomingWsMessage): void;

  /**
   * Handles communication errors
   * @param error Strongly typed communication error
   */
  onError?(error: GpacCommunicationError): void;

  /**
   * Processes connection state changes
   * @param status Current connection status
   */
  onStatusChange?(status: ConnectionStatus): void;

  /**
   * Optional connection callback; the current service never calls it.
   */
  onConnect?(): void;

  /**
   * Optional disconnection callback; the current service never calls it.
   */
  onDisconnect?(): void;
}
