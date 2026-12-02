import { useMemo } from 'react';
import { useDataSource } from '@/services/dataSource/DataSourceContext';

/** Returns the current data mode with its `isLive` and `isHistory` flags. */
export const useDataMode = () => {
  const { mode } = useDataSource();

  return useMemo(
    () => ({
      mode,
      isLive: mode === 'live',
      isHistory: mode === 'history',
    }),
    [mode],
  );
};
