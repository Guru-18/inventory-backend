import { rentForPeriod } from './receipt-calc';
import { round2, round3 } from './round';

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

const DAY_IN_MS = 24 * 60 * 60 * 1000;
/** A date as a day number, so that days can be counted by subtracting. */
const toDayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY_IN_MS;
const toDate = (dayNumber: number) => new Date(dayNumber * DAY_IN_MS).toISOString().slice(0, 10);

export const signedQty = (move: Pick<RentalMovement, 'transType' | 'qty'>) =>
  move.transType === 'RETURNED' ? -move.qty : move.qty;

/**
 * Rent for one vendor + item between two dates (both included). The period is cut at every
 * movement: the days before
 * a movement are charged at the old quantity, the day of the movement itself at the new quantity,
 * because the last
 * stretch is (to - last movement) + 1 days. Rent per day = rent per month / 30.
 * A movement without a rent (usual for returns) keeps the current rate; the VBA would have
 * charged 0 from then on.
 */
export function rentStatement(movements: RentalMovement[], from: string, to: string) {
  const sorted = [...movements].sort((a, b) => a.date.localeCompare(b.date));
  const stretches: RentStretch[] = [];
  let openingQty = 0;
  let qty = 0; // on hire right now
  let rate = 0; // rent per month per piece right now
  let stretchStart = toDayNumber(from);

  /** Ends the current stretch the day before `day`; the next stretch starts on `day`. */
  const closeStretch = (day: number) => {
    const days = day - stretchStart;
    if (days > 0 && qty !== 0) {
      stretches.push({
        from: toDate(stretchStart),
        to: toDate(day - 1),
        days,
        qty,
        rentPerMonthPerPiece: rate,
        rent: round2(rentForPeriod(rate, qty, days)),
      });
    }
    stretchStart = day;
  };

  for (const movement of sorted) {
    if (movement.date > to) break;
    if (movement.date >= from) closeStretch(toDayNumber(movement.date));
    qty = round3(qty + signedQty(movement));
    if (movement.rentPerMonthPerPiece > 0) rate = movement.rentPerMonthPerPiece;
    if (movement.date < from) openingQty = qty;
  }
  closeStretch(toDayNumber(to) + 1); // the last day is included

  return {
    openingQty,
    closingQty: qty,
    stretches,
    totalRent: round2(stretches.reduce((sum, stretch) => sum + stretch.rent, 0)),
  };
}
