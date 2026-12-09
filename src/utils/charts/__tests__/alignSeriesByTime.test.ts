import { describe, it, expect } from 'vitest';
import { alignSeriesByTime } from '../alignSeriesByTime';

interface Sample {
  sessionTimeUs: number;
  value: number;
}

const align = (seriesPoints: Sample[][]) =>
  alignSeriesByTime(
    seriesPoints,
    (sample) => sample.sessionTimeUs,
    (sample) => sample.value,
  );

describe('alignSeriesByTime', () => {
  it('returns a single series as its own times and values', () => {
    const data = align([
      [
        { sessionTimeUs: 1_000_000, value: 10 },
        { sessionTimeUs: 2_000_000, value: 20 },
      ],
    ]);
    expect(data).toEqual([
      [1_000_000, 2_000_000],
      [10, 20],
    ]);
  });

  it('places each value at its own time, null where a series has no point', () => {
    const data = align([
      [
        { sessionTimeUs: 1_000_000, value: 10 },
        { sessionTimeUs: 3_000_000, value: 30 },
      ],
      [
        { sessionTimeUs: 2_000_000, value: 20 },
        { sessionTimeUs: 3_000_000, value: 35 },
      ],
    ]);
    expect(data).toEqual([
      [1_000_000, 2_000_000, 3_000_000],
      [10, null, 30],
      [null, 20, 35],
    ]);
  });

  it('gives each series its value at a shared time', () => {
    const data = align([
      [{ sessionTimeUs: 5_000_000, value: 1 }],
      [{ sessionTimeUs: 5_000_000, value: 2 }],
    ]);
    expect(data).toEqual([[5_000_000], [1], [2]]);
  });

  it('returns a placeholder time and null columns when no series has points', () => {
    expect(align([])).toEqual([[0]]);
    expect(align([[], []])).toEqual([[0], [null], [null]]);
  });

  it('keeps only the points inside the window', () => {
    const data = alignSeriesByTime(
      [
        [
          { sessionTimeUs: 1_000_000, value: 10 },
          { sessionTimeUs: 2_000_000, value: 20 },
          { sessionTimeUs: 3_000_000, value: 30 },
        ],
      ],
      (sample: Sample) => sample.sessionTimeUs,
      (sample: Sample) => sample.value,
      1000,
    );
    expect(data).toEqual([
      [2_000_000, 3_000_000],
      [20, 30],
    ]);
  });
});
