export enum SubscriptionType {
  SESSION_STATS = 'session_stats',
  FILTER_STATS = 'filter_stats',
  CPU_STATS = 'cpu_stats',
  LOGS = 'logs',
}

export interface SubscriptionConfig {
  type: SubscriptionType;
  filterIdx?: number;
  filterName?: string;
  argumentName?: string;
  logLevel?: string;
}
