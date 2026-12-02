import type { GPACTypes } from './gpac_args';

type BinaryGpacType = 'mem' | 'cmem';

export type PidPropertyValue<T extends keyof GPACTypes> =
  T extends BinaryGpacType ? string | null : GPACTypes[T];

/**
 * PID Property structure
 * Represents a single property of a PID with its type and value
 */
export interface PidProperty<T extends keyof GPACTypes = keyof GPACTypes> {
  name: string;
  type: T;
  value: PidPropertyValue<T>;
}

/**
 * Map of PID properties
 * Key: property name (e.g., "Width", "CodecID", "buffer")
 * Value: PidProperty with type and value
 */
export type PidPropsMap = Record<string, PidProperty>;
