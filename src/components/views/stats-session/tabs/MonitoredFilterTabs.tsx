import React, { useMemo, useEffect, useRef, useCallback } from 'react';
import { EnrichedFilterOverview } from '@/types/domain/gpac/model';
import { TabsContent } from '@/components/ui/tabs';
import { FilterTabContent } from '../monitored_filters/tabs/FilterTabContent';
import { useFilterStats } from '@/components/views/stats-session/hooks/stats/useFilterStats';
import { useAppDispatch, useAppSelector } from '@/shared/hooks/redux';
import {
  clearInitialTab,
  InitialTabType,
} from '@/shared/store/slices/graphSlice';
import { store } from '@/shared/store';
import {
  FilterStatsResponse,
  PIDproperties,
} from '@/types/domain/gpac/filter-stats';
import { selectActiveConnection } from '@/shared/store/selectors';
import { selectParsedStatus } from '@/shared/store/selectors/monitoredFilter';
import { ConnectionStatus } from '@/types/communication/shared';
import { stablePidList, type PidCache } from '../utils/stablePidList';

interface MonitoredFilterTabsProps {
  monitoredFilters: Map<number, EnrichedFilterOverview>;
  activeTab: string;
  onCardClick: (idx: number) => void;
  onOpenProperties: (filter: EnrichedFilterOverview) => void;
}

export const MonitoredFilterTabs: React.FC<MonitoredFilterTabsProps> = ({
  monitoredFilters,
  activeTab,
  onCardClick,
  onOpenProperties,
}) => {
  return (
    <>
      {Array.from(monitoredFilters.entries()).map(([idx, filter]) => {
        const isActive = activeTab === `filter-${idx}`;

        return (
          <MonitoredFilterTab
            key={`filter-${idx}`}
            idx={idx}
            filter={filter}
            isActive={isActive}
            onCardClick={onCardClick}
            onOpenProperties={onOpenProperties}
          />
        );
      })}
    </>
  );
};

interface MonitoredFilterTabProps {
  idx: number;
  filter: EnrichedFilterOverview;
  isActive: boolean;
  isDetached?: boolean;
  onCardClick: (idx: number) => void;
  onOpenProperties: (filter: EnrichedFilterOverview) => void;
}

// Internal component for detached mode
export const MonitoredFilterContent: React.FC<MonitoredFilterTabProps> = ({
  filter,
  isActive,
  isDetached = false,
  onCardClick,
  onOpenProperties,
}) => {
  const dispatch = useAppDispatch();

  // Track initialTab - capture synchronously when tab becomes active
  const initialTabRef = useRef<InitialTabType | null>(null);
  const lastAppliedTabRef = useRef<InitialTabType | null>(null);
  const currentInitialTab = store.getState().graph.initialTab;

  // Capture new initialTab when it's different from last applied (ignore null)
  if (
    isActive &&
    currentInitialTab !== null &&
    currentInitialTab !== lastAppliedTabRef.current
  ) {
    initialTabRef.current = currentInitialTab;
    lastAppliedTabRef.current = currentInitialTab;
  }

  // Clear initialTab in effect
  useEffect(() => {
    if (initialTabRef.current) {
      dispatch(clearInitialTab());
      lastAppliedTabRef.current = null; // Reset to allow next capture
    }
  }, [dispatch]);

  // Subscribe to live stats when tab is active
  const { stats, isLoading } = useFilterStats(filter.idx, isActive);

  const parsedStatus = useAppSelector((state) =>
    selectParsedStatus(state, filter.idx),
  );

  const isConnected = useAppSelector(
    (state) =>
      selectActiveConnection(state)?.status === ConnectionStatus.CONNECTED,
  );

  // Effective loading: true only when connected and waiting for first stats.

  const effectiveIsLoading =
    isConnected &&
    (isLoading || (isActive && (!stats || stats.idx !== filter.idx)));

  const filterWithStats = useMemo(
    () => ({ ...filter, ...stats }),
    [filter, stats],
  );

  const inputPidCacheRef = useRef<PidCache>(new Map());
  const outputPidCacheRef = useRef<PidCache>(new Map());

  const tabsData = useMemo(() => {
    return {
      overviewData: {
        filterIdx: filterWithStats.idx,
        name: filterWithStats.name,
        type: filterWithStats.type,
        status: filterWithStats.status,
        parsedStatus,
        time: filterWithStats.time,
        last_task_time: filterWithStats.last_task_time,
        pck_done: filterWithStats.pck_done,
        pck_sent: filterWithStats.pck_sent,
        bytes_done: filterWithStats.bytes_done,
        bytes_sent: filterWithStats.bytes_sent,
        nb_ipid: filterWithStats.nb_ipid,
        nb_opid: filterWithStats.nb_opid,
      },
      networkData: {
        bytesSent: filterWithStats.bytes_sent || 0,
        bytesReceived: filterWithStats.bytes_done || 0,
        packetsSent: filterWithStats.pck_sent || 0,
        packetsReceived: filterWithStats.pck_done || 0,
      },
      inputPids: stablePidList(
        inputPidCacheRef.current,
        (stats as FilterStatsResponse)?.ipids as
          | Record<string, PIDproperties>
          | undefined,
      ),
      outputPids: stablePidList(
        outputPidCacheRef.current,
        (stats as FilterStatsResponse)?.opids as
          | Record<string, PIDproperties>
          | undefined,
      ),
    };
  }, [filterWithStats, stats, parsedStatus]);

  const handleBack = useCallback(() => {
    // back to the main dashboard view
    onCardClick(-1);
  }, [onCardClick]);

  const handleOpenProperties = useCallback(() => {
    onOpenProperties(filter);
  }, [onOpenProperties, filter]);

  return (
    <div className="flex-1 px-4">
      <FilterTabContent
        {...tabsData}
        filterData={(stats ?? undefined) as FilterStatsResponse | undefined}
        onBack={handleBack}
        onOpenProperties={handleOpenProperties}
        initialTab={initialTabRef.current || undefined}
        isLoading={effectiveIsLoading}
        isDetached={isDetached}
      />
    </div>
  );
};

export const MonitoredFilterTab: React.FC<MonitoredFilterTabProps> = (
  props,
) => {
  return (
    <TabsContent value={`filter-${props.idx}`} className="mt-0 flex-1 pb-4">
      <MonitoredFilterContent {...props} />
    </TabsContent>
  );
};
