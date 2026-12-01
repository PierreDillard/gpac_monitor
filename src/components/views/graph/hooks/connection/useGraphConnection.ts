import { useCallback, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/shared/hooks/redux';
import { clearAllSessionData } from '@/shared/store/actions/globalActions';
import { useGpacService } from '@/shared/hooks/connection/useGpacService';
import { selectActiveConnection } from '@/shared/store/selectors';
import { useDataMode } from '@/shared/hooks/data/useDataMode';

interface UseGraphConnectionProps {
  setConnectionError: (error: string | null) => void;
}

/**
 * Hook for managing  connection to GPAC service
 * Handles connection, reconnection, and message processing
 */
export const useGraphConnection = ({
  setConnectionError,
}: UseGraphConnectionProps) => {
  const dispatch = useAppDispatch();
  const service = useGpacService();
  const activeConnection = useAppSelector(selectActiveConnection);
  const { isLive } = useDataMode();

  const connectionId = activeConnection?.id;
  const connectionAddress = activeConnection?.address;

  // Separate effect for establishing connection
  useEffect(() => {
    if (!isLive) {
      return;
    }

    if (!connectionAddress) {
      setConnectionError('No active connection selected');
      return;
    }

    let isMounted = true;

    // Try to connect to the service
    const connectToService = async () => {
      try {
        // Check if already connected to avoid multiple connections
        if (service.isConnected()) {
          if (service.getConnectedAddress() === connectionAddress) {
            if (isMounted) {
              setConnectionError(null);
            }
            return;
          }
          service.disconnect();
        }

        await service.connectService(connectionAddress);

        if (isMounted) {
          setConnectionError(null);
        }
      } catch (error) {
        if (isMounted) {
          const errorMessage =
            error instanceof Error
              ? error.message
              : `Start GPAC with -rmt to connect to ${connectionAddress}, then click Retry.`;
          setConnectionError(errorMessage);
        }
      }
    };

    // Start connection
    connectToService();

    // Cleanup function
    return () => {
      isMounted = false;
    };
  }, [service, setConnectionError, connectionId, connectionAddress, isLive]);

  // Function to retry connection
  const retryConnection = useCallback(() => {
    if (!connectionAddress) {
      setConnectionError('No active connection selected');
      return;
    }

    // Clear previous session data before reconnecting
    dispatch(clearAllSessionData());
    setConnectionError(null);

    try {
      service
        .connectService(connectionAddress)
        .then(() => {
          setConnectionError(null);
        })
        .catch((err: Error) => {
          setConnectionError(err.message);
        });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to retry connection';
      setConnectionError(errorMessage);
    }
  }, [service, dispatch, setConnectionError, connectionAddress]);

  return { retryConnection };
};
