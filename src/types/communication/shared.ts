/**
 * Core message types supported by GPAC communication protocol.
 * Extensible for future message types.
 */
export type GpacMessageType =
  | 'get_all_filters'
  | 'filter_args_details'
  | 'update_arg'
  | 'get_png'
  | 'filters'
  | 'details'
  | 'subscribe_filter'
  | 'unsubscribe_filter'
  | 'subscribe_session'
  | 'unsubscribe_session'
  | 'subscribe_cpu_stats'
  | 'unsubscribe_cpu_stats'
  | 'subscribe_logs'
  | 'unsubscribe_logs'
  | 'update_log_level'
  | 'log_batch'
  | 'log_config_changed'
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
