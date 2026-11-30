import { useEffect } from 'react';
import { gpacService } from '@/services/gpacService';
import { useAppSelector } from '../redux';
import { selectActiveConnection } from '@/shared/store/selectors';
import { useDataSource } from '@/services/dataSource/DataSourceContext';
import { ConnectionStatus } from '@/types/communication/shared';

type UseServiceReadyOptions = { enabled?: boolean };
type UseServiceReadyResult = { isReady: boolean };

export function useServiceReady({
  enabled = true,
}: UseServiceReadyOptions = {}): UseServiceReadyResult {
  const activeConnection = useAppSelector(selectActiveConnection);
  const { mode } = useDataSource();

  const connectionId = activeConnection?.id;
  const connectionAddress = activeConnection?.address;
  // History mode must never open the live WS: the server registers every
  // client in all_clients and broadcasts live graph updates to all of them.
  const liveEnabled = enabled && mode !== 'history';

  useEffect(() => {
    if (!liveEnabled || !connectionAddress) return;
    gpacService.ready(connectionAddress).catch(() => undefined);
  }, [liveEnabled, connectionId, connectionAddress]);

  return {
    isReady:
      liveEnabled && activeConnection?.status === ConnectionStatus.CONNECTED,
  };
}
