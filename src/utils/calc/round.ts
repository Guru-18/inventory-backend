/**
 * Rounding helpers used by all calculations.
 *
 * Number.EPSILON is a tiny amount that corrects how computers store decimals:
 * without it 1.005 would be rounded to 1.00 instead of 1.01.
 */

/** Money: 2 decimals. */
export const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

/** Quantities: 3 decimals. */
export const round3 = (value: number) => Math.round(value * 1000) / 1000;

/** Rates: 4 decimals. */
export const round4 = (value: number) => Math.round(value * 10000) / 10000;
