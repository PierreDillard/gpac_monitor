import { useAppSelector } from '@/shared/hooks/redux';
import { useServiceReady } from '@/shared/hooks/connection/useServiceReady';
import { selectActiveConnection } from '@/shared/store/selectors';
import { useDataMode } from '@/shared/hooks/data/useDataMode';
import { ConnectionStatus } from '@/types/communication/shared';

/**
 * Graph error screen: message derived from the store connection status, and Retry.
 * The connection itself is owned by useServiceReady.
 */
export const useGraphConnectionError = () => {
  const activeConnection = useAppSelector(selectActiveConnection);
  const { isLive } = useDataMode();
  const { retry } = useServiceReady();

  let connectionError: string | null = null;
  if (isLive && !activeConnection) {
    connectionError = 'No active connection selected';
  } else if (isLive && activeConnection?.status === ConnectionStatus.ERROR) {
    connectionError = `Start GPAC with -rmt to connect to ${activeConnection.address}, then click Retry.`;
  }

  return { connectionError, retryConnection: retry };
};
