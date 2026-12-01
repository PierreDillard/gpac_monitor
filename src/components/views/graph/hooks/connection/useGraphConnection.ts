import { useCallback, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/shared/hooks/redux';
import { clearAllSessionData } from '@/shared/store/actions/globalActions';
import { useGpacService } from '@/shared/hooks/connection/useGpacService';
import { useServiceReady } from '@/shared/hooks/connection/useServiceReady';
import { selectActiveConnection } from '@/shared/store/selectors';
import { useDataMode } from '@/shared/hooks/data/useDataMode';
import { ConnectionStatus } from '@/types/communication/shared';

interface UseGraphConnectionProps {
  setConnectionError: (error: string | null) => void;
}

const connectionErrorMessage = (address: string) =>
  `Start GPAC with -rmt to connect to ${address}, then click Retry.`;

/**
 * Graph connection: error message from the store status, address switch and retry.
 * The initial connection is opened by useServiceReady, like other widgets.
 */
export const useGraphConnection = ({
  setConnectionError,
}: UseGraphConnectionProps) => {
  const dispatch = useAppDispatch();
  const service = useGpacService();
  const activeConnection = useAppSelector(selectActiveConnection);
  const { isLive } = useDataMode();
  useServiceReady();

  const connectionId = activeConnection?.id;
  const connectionAddress = activeConnection?.address;
  const connectionStatus = activeConnection?.status;

  useEffect(() => {
    if (!isLive) {
      return;
    }
    if (!connectionAddress) {
      setConnectionError('No active connection selected');
      return;
    }
    if (connectionStatus === ConnectionStatus.ERROR) {
      setConnectionError(connectionErrorMessage(connectionAddress));
    } else if (connectionStatus === ConnectionStatus.CONNECTED) {
      setConnectionError(null);
    }
  }, [isLive, connectionAddress, connectionStatus, setConnectionError]);

  // Address switch: ready() keeps the previous address's cached promise.
  useEffect(() => {
    if (!isLive || !connectionAddress || !service.isConnected()) {
      return;
    }
    if (service.getConnectedAddress() === connectionAddress) {
      return;
    }
    service.disconnect();
    service.connectService(connectionAddress).catch(() => {
      setConnectionError(connectionErrorMessage(connectionAddress));
    });
  }, [service, setConnectionError, connectionId, connectionAddress, isLive]);

  const retryConnection = useCallback(() => {
    if (!connectionAddress) {
      setConnectionError('No active connection selected');
      return;
    }
    // Clear previous session data before reconnecting
    dispatch(clearAllSessionData());
    setConnectionError(null);

    service
      .connectService(connectionAddress)
      .then(() => {
        setConnectionError(null);
      })
      .catch(() => {
        setConnectionError(connectionErrorMessage(connectionAddress));
      });
  }, [service, dispatch, setConnectionError, connectionAddress]);

  return { retryConnection };
};
