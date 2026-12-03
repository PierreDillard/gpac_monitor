/** Message type the client sends to the GPAC server (`GpacMessage.type`). */
export type GpacMessageType =
  | 'get_all_filters'
  | 'filter_args_details'
  | 'update_arg'
  | 'subscribe_filter'
  | 'unsubscribe_filter'
  | 'subscribe_session'
  | 'unsubscribe_session'
  | 'subscribe_cpu_stats'
  | 'unsubscribe_cpu_stats'
  | 'subscribe_logs'
  | 'update_log_level'
  | 'get_command_line'
  | 'start_pid_preview'
  | 'stop_pid_preview';

/**
 * Outgoing message to the GPAC server: a `type` (also sent as `message`)
 * plus any message-specific fields.
 */
export interface GpacMessage {
  type: GpacMessageType;
  message?: GpacMessageType;
  [key: string]: any;
}

/**
 * Connection status enumeration for precise state management.
 */
export enum ConnectionStatus {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED',
  ERROR = 'ERROR',
}
