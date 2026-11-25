import { useEffect } from 'react';
import { useGpacService } from '@/shared/hooks/connection/useGpacService';
import { useAppSelector } from '@/shared/hooks/redux';
import type { GpacArgument } from '@/types/domain/gpac/gpac_args';
import { useDataMode } from '@/shared/hooks/data/useDataMode';
import { selectFilterArgs } from '@/shared/store/selectors/session';

const NO_ARGS: GpacArgument[] = [];

/**
 * Read filter argument values from Redux, in live and history.
 * In live, also request the filter's arguments while the panel is open.
 */
export const useFilterArgsSubscription = (filterIdx: number | undefined) => {
  const gpacService = useGpacService();
  const { isHistory } = useDataMode();
  const args = useAppSelector((state) =>
    filterIdx !== undefined
      ? selectFilterArgs(state, filterIdx.toString())
      : undefined,
  );

  useEffect(() => {
    if (filterIdx === undefined || isHistory) return;
    return gpacService
      .getFilterArgsHandler()
      .subscribeToFilterArgsDetails(filterIdx, () => {});
  }, [filterIdx, gpacService, isHistory]);

  return args ?? NO_ARGS;
};
