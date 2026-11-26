import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { HistoryCollector } from './HistoryCollector.js';

const FULLSCREEN_ON = [{ name: 'fullscreen', value: 'true' }];
const VDELAY_CHANGED = [{ name: 'vdelay', value: '0/1' }];

function makeCollector() {
  const collector = new HistoryCollector('test-history');
  collector.writer.writeEvent = vi.fn(() => false);
  collector.writer.addEventIndex = vi.fn();
  collector.writer.writeCheckpoint = vi.fn();
  return collector;
}

function recordGraphWithArgs(collector, argsByFilter, graphVersion) {
  const filters = Object.keys(argsByFilter).map((idx) => ({ idx: Number(idx), name: `f${idx}` }));
  const instances = Object.values(argsByFilter).map((args) => ({
    nb_ipid: 0,
    nb_opid: 0,
    all_args: () => args,
  }));
  collector.recordGraph(filters, instances, graphVersion);
}

function lastCheckpoint(collector) {
  const calls = collector.writer.writeCheckpoint.mock.calls;
  return calls[calls.length - 1][1];
}

describe('HistoryCollector checkpoint arg_state', () => {
  let originalSession;
  beforeEach(() => {
    originalSession = globalThis.session;
    globalThis.session = { session_metrics: null };
  });
  afterEach(() => {
    globalThis.session = originalSession;
  });

  it('keeps an arg changed before an earlier checkpoint in the following checkpoints', () => {
    const collector = makeCollector();
    recordGraphWithArgs(collector, { 2: [], 3: [] }, 4);
    collector._writeCheckpointIfNeeded(1, 10);

    collector.recordArgUpdated([2], { 2: FULLSCREEN_ON });
    collector._writeCheckpointIfNeeded(2, 20);
    collector.recordArgUpdated([3], { 3: VDELAY_CHANGED });
    collector._writeCheckpointIfNeeded(3, 30);

    expect(lastCheckpoint(collector).arg_state[2]).toEqual(FULLSCREEN_ON);
    expect(lastCheckpoint(collector).arg_state[3]).toEqual(VDELAY_CHANGED);
  });

  it('carries the graph event args in the checkpoint that follows a graph change', () => {
    const collector = makeCollector();
    recordGraphWithArgs(collector, { 2: [] }, 4);
    collector.recordArgUpdated([2], { 2: FULLSCREEN_ON });
    collector._writeCheckpointIfNeeded(7, 70);

    recordGraphWithArgs(collector, { 2: FULLSCREEN_ON }, 5);
    collector._writeCheckpointIfNeeded(8, 80);

    expect(lastCheckpoint(collector).arg_state[2]).toEqual(FULLSCREEN_ON);
  });
});
