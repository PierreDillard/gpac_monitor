export enum SubscriptionType {
  SESSION_STATS = 'session_stats',
  FILTER_STATS = 'filter_stats',
  CPU_STATS = 'cpu_stats',
  LOGS = 'logs',
}

export interface SubscriptionConfig {
  type: SubscriptionType;
  interval?: number;
  filterIdx?: number;
  filterName?: string;
  argumentName?: string;
  logLevel?: string;
}

export interface SubscriptionResult<T = unknown> {
  data: T;
  timestamp: number;
  subscriptionId: string;
}
export type SubscriptionCallback<T = unknown> = (
  result: SubscriptionResult<T>,
) => void;
