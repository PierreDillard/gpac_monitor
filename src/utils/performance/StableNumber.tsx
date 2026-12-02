import { memo } from 'react';

interface StableNumberProps {
  value: number;
  className?: string;
  maxValue?: number;
  format?: (n: number) => string;
}

/**
 * Stable number display for live counters that update frequently.
 * Limits CLS (Cumulative Layout Shift) with a minimum width (stat-num class).
 * Uses tabular-nums for monospaced digits.
 *
 * Without `format`: shows exact count if < maxValue (default 100), otherwise "+{maxValue}"
 * Re-renders only when `value` changes.
 */
export const StableNumber = memo<StableNumberProps>(
  ({ value, className = '', maxValue = 100, format }) => {
    const displayValue = format
      ? format(value)
      : value >= maxValue
        ? `+${maxValue}`
        : String(value);

    return <span className={`stat-num ${className}`}>{displayValue}</span>;
  },
  (prev, next) => prev.value === next.value,
);

StableNumber.displayName = 'StableNumber';
