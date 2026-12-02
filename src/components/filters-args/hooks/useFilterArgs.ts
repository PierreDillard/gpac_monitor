import { useEffect } from 'react';
import { useGpacService } from '@/shared/hooks/connection/useGpacService';
import { useAppSelector } from '@/shared/hooks/redux';
import type { GpacArgument } from '@/types/domain/gpac/gpac_args';
import { useDataMode } from '@/shared/hooks/data/useDataMode';
import { selectFilterArgs } from '@/shared/store/selectors/session';

const NO_ARGS: GpacArgument[] = [];

/**
 * Read filter argument values from Redux, in live and history.
 * In live, also request them each time a filter index is set or changes;
 * the GPAC service must be loaded.
 */
export const useFilterArgs = (filterIdx: number | undefined) => {
  const gpacService = useGpacService();
  const { isHistory } = useDataMode();
  const args = useAppSelector((state) =>
    filterIdx !== undefined
      ? selectFilterArgs(state, filterIdx.toString())
      : undefined,
  );

  useEffect(() => {
    if (filterIdx === undefined || isHistory) return;
    gpacService
      .getFilterArgsHandler()
      .requestFilterArgs(filterIdx)
      .catch(() => {});
  }, [filterIdx, gpacService, isHistory]);

  return args ?? NO_ARGS;
};
