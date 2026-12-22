/**
 * Normalises free-text master values the way the Excel data needs: trim, collapse spaces,
 * upper-case.
 */
export function norm(value: unknown): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

export function normOrNull(value: unknown): string | null {
  const text = norm(value);
  return text === '' || text === 'NA' || text === 'N/A' ? null : text;
}

/**
 * Today's date in India as YYYY-MM-DD (toISOString() is UTC and gives yesterday before 05:30 IST).
 */
export const todayIst = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
