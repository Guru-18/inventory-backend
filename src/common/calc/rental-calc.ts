import { rentForPeriod } from './receipt-calc';

/** Rent rules ported from RentalPartywise.frm (partywise rent report). */

export interface RentalMovement {
  date: string; // YYYY-MM-DD
  transType: string; // RECEIVED | RETURNED
  qty: number; // positive
  rentPerMonthPerPiece: number;
}

export interface RentStretch {
  from: string;
  to: string; // inclusive
  days: number;
  qty: number;
  rentPerMonthPerPiece: number;
  rent: number;
}

const DAY = 86_400_000;
const toDay = (d: string) => Date.parse(`${d}T00:00:00Z`) / DAY;
const toDate = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const round3 = (n: number) => Math.round(n * 1000) / 1000;

export const signedQty = (m: Pick<RentalMovement, 'transType' | 'qty'>) => (m.transType === 'RETURNED' ? -m.qty : m.qty);

/**
 * Rent for one vendor + item between two dates (both included). The period is cut at every movement: the days before
 * a movement are charged at the old quantity, the day of the movement itself at the new quantity, because the last
 * stretch is (to - last movement) + 1 days. Rent per day = rent per month / 30.
 * A movement without a rent (usual for returns) keeps the current rate; the VBA would have charged 0 from then on.
 */
export function rentStatement(movements: RentalMovement[], from: string, to: string) {
  const sorted = [...movements].sort((a, b) => a.date.localeCompare(b.date));
  let qty = 0, rate = 0, openingQty = 0;
  let start = toDay(from);
  const end = toDay(to);
  const stretches: RentStretch[] = [];
  const close = (until: number) => {
    const days = until - start;
    if (days > 0 && qty !== 0) {
      stretches.push({ from: toDate(start), to: toDate(until - 1), days, qty, rentPerMonthPerPiece: rate, rent: round2(rentForPeriod(rate, qty, days)) });
    }
    start = until;
  };
  for (const m of sorted) {
    if (m.date > to) break;
    if (m.date >= from) close(toDay(m.date));
    qty = round3(qty + signedQty(m));
    if (m.rentPerMonthPerPiece > 0) rate = m.rentPerMonthPerPiece;
    if (m.date < from) openingQty = qty;
  }
  close(end + 1);
  return { openingQty, closingQty: qty, stretches, totalRent: round2(stretches.reduce((s, x) => s + x.rent, 0)) };
}
