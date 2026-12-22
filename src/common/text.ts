/** Normalises free-text master values the way the Excel data needs: trim, collapse spaces, upper-case. */
export function norm(v: unknown): string {
  return String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

export function normOrNull(v: unknown): string | null {
  const s = norm(v);
  return s === '' || s === 'NA' || s === 'N/A' ? null : s;
}

/** Today's date in India as YYYY-MM-DD (toISOString() is UTC and gives yesterday before 05:30 IST). */
export const todayIst = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
