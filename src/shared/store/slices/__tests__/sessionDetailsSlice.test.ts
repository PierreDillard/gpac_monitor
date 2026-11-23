import { describe, it, expect } from 'vitest';
import reducer, {
  setCommandLine,
  setSystemStats,
  bulkAddSystemStats,
  hydrateSessionDetails,
  clearSessionDetails,
  SessionDetailsState,
} from '../sessionDetailsSlice';
import type { CPUStats } from '@/types/domain/system';
import { UNLIMITED_MAX_POINTS } from '@/utils/charts/duration';

const initialState: SessionDetailsState = {
  commandLine: null,
  systemStats: null,
  systemStatsHistory: [],
};

const mockStats: CPUStats = {
  timestamp: 1000,
  total_cpu_usage: 20,
  process_cpu_usage: 5,
  process_memory: 100,
  physical_memory: 8000,
  physical_memory_avail: 4000,
  gpac_memory: 50,
  nb_cores: 8,
  thread_count: 12,
  memory_usage_percent: 50,
  process_memory_percent: 1.25,
  gpac_memory_percent: 0.6,
  cpu_efficiency: 95,
};

const makeStatsSeries = (count: number): CPUStats[] =>
  Array.from({ length: count }, (_value, index) => ({
    ...mockStats,
    timestamp: index,
  }));

describe('sessionDetailsSlice', () => {
  it('should return initial state', () => {
    expect(reducer(undefined, { type: '@@INIT' })).toEqual(initialState);
  });

  it('setCommandLine sets the command line', () => {
    const state = reducer(initialState, setCommandLine('gpac -i src.mp4'));
    expect(state.commandLine).toBe('gpac -i src.mp4');
  });

  it('setCommandLine accepts null', () => {
    const state = reducer(
      { ...initialState, commandLine: 'foo' },
      setCommandLine(null),
    );
    expect(state.commandLine).toBeNull();
  });

  it('setSystemStats updates systemStats', () => {
    const state = reducer(initialState, setSystemStats(mockStats));
    expect(state.systemStats).toEqual(mockStats);
  });

  it('setSystemStats evicts the oldest point beyond the bound', () => {
    const full: SessionDetailsState = {
      ...initialState,
      systemStatsHistory: makeStatsSeries(UNLIMITED_MAX_POINTS),
    };
    const state = reducer(
      full,
      setSystemStats({ ...mockStats, timestamp: UNLIMITED_MAX_POINTS }),
    );
    expect(state.systemStatsHistory).toHaveLength(UNLIMITED_MAX_POINTS);
    expect(state.systemStatsHistory[0].timestamp).toBe(1);
    expect(state.systemStatsHistory.at(-1)?.timestamp).toBe(
      UNLIMITED_MAX_POINTS,
    );
  });

  it('bulkAddSystemStats trims the overflow and keeps the last point', () => {
    const batch = makeStatsSeries(UNLIMITED_MAX_POINTS + 3);
    const state = reducer(initialState, bulkAddSystemStats(batch));
    expect(state.systemStatsHistory).toHaveLength(UNLIMITED_MAX_POINTS);
    expect(state.systemStatsHistory[0].timestamp).toBe(3);
    expect(state.systemStats?.timestamp).toBe(UNLIMITED_MAX_POINTS + 2);
  });

  it('hydrateSessionDetails sets both fields', () => {
    const state = reducer(
      initialState,
      hydrateSessionDetails({
        commandLine: 'gpac -i x.mp4',
        systemStats: mockStats,
      }),
    );
    expect(state.commandLine).toBe('gpac -i x.mp4');
    expect(state.systemStats).toEqual(mockStats);
  });

  it('hydrateSessionDetails is partial — omitted fields unchanged', () => {
    const base: SessionDetailsState = {
      commandLine: 'existing',
      systemStats: mockStats,
      systemStatsHistory: [],
    };
    const state = reducer(base, hydrateSessionDetails({ commandLine: 'new' }));
    expect(state.commandLine).toBe('new');
    expect(state.systemStats).toEqual(mockStats);
  });

  it('clearSessionDetails resets to initial state', () => {
    const populated: SessionDetailsState = {
      commandLine: 'gpac',
      systemStats: mockStats,
      systemStatsHistory: [],
    };
    const state = reducer(populated, clearSessionDetails());
    expect(state).toEqual(initialState);
  });
});
