import { useState, useEffect, useMemo } from 'react';
import { ChartDuration, getDurationInMs } from '@/utils/charts';

/**
 * Hook for managing chart duration and window duration
 *
 * @param storageKey - LocalStorage key for persisting duration preference
 * @param defaultDuration - Default duration value
 * @returns Duration state and derived values
 */
export const useChartDuration = (
  storageKey: string,
  defaultDuration: ChartDuration,
) => {
  const [duration, setDuration] = useState<ChartDuration>(() => {
    const stored = localStorage.getItem(storageKey);
    return (stored as ChartDuration) || defaultDuration;
  });

  useEffect(() => {
    localStorage.setItem(storageKey, duration);
  }, [duration, storageKey]);

  const windowDuration = useMemo(() => getDurationInMs(duration), [duration]);

  return {
    duration,
    setDuration,
    windowDuration,
  };
};
