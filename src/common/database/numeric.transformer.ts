import { ValueTransformer } from 'typeorm';

/**
 * Postgres returns NUMERIC columns as strings to avoid precision loss.
 * Quantities and money in this app fit safely in a JS number, so convert.
 */
export const numeric: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) => (value === null || value === undefined ? value : Number(value)),
};

/** Shorthand column options for quantities (3 decimals) and money (2 decimals). */
export const QTY = {
  type: 'numeric',
  precision: 14,
  scale: 3,
  default: 0,
  transformer: numeric,
} as const;
export const MONEY = {
  type: 'numeric',
  precision: 14,
  scale: 2,
  default: 0,
  transformer: numeric,
} as const;
export const RATE = {
  type: 'numeric',
  precision: 14,
  scale: 4,
  default: 0,
  transformer: numeric,
} as const;
export const PCT = {
  type: 'numeric',
  precision: 6,
  scale: 2,
  default: 0,
  transformer: numeric,
} as const;
