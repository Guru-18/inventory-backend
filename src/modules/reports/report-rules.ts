import { ReportRow } from './report.types';

/** Pure row builders for the reports that need more than SQL. */

const round = (n: number, d = 3) => Math.round((n + Number.EPSILON) * 10 ** d) / 10 ** d;

export const monthRange = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return { first: `${month}-01`, last: `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}` };
};

/** Months from..to as YYYY-MM. */
export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  let [y, m] = from.split('-').map(Number);
  for (let k = from.slice(0, 7); k <= to.slice(0, 7); k = `${y}-${String(m).padStart(2, '0')}`) {
    out.push(k);
    if (++m > 12) { m = 1; y++; }
  }
  return out;
}

export interface MonthlyStockInput {
  itemCode: string; itemDescription: string; unit: string; materialHead: string | null;
  prevQty: number; prevAmount: number; monthQty: number; monthAmount: number; issued: number; materialOut: number; returned: number;
}

/**
 * Monthly stock statement (MonthlyStockReport.frm CreateStockSheet). Issues, MON and returns are cumulative to the month end:
 * theoretical stock = total receipts - issues - MON + returns; average rate = total receipt value / total receipt qty.
 */
export function monthlyStockRow(i: MonthlyStockInput): ReportRow | null {
  const totalQty = round(i.prevQty + i.monthQty), totalAmount = round(i.prevAmount + i.monthAmount, 2);
  if (!totalQty && !i.issued && !i.materialOut && !i.returned) return null; // all-zero rows are left out, as in the VBA
  return {
    materialHead: i.materialHead, itemCode: i.itemCode, itemDescription: i.itemDescription, unit: i.unit,
    prevQty: i.prevQty, prevAmount: round(i.prevAmount, 2), monthQty: i.monthQty,
    monthRate: i.monthQty ? round(i.monthAmount / i.monthQty, 4) : 0, monthAmount: round(i.monthAmount, 2),
    totalQty, totalAmount, issued: i.issued, materialOut: i.materialOut, returned: i.returned,
    theoretical: round(totalQty - i.issued - i.materialOut + i.returned),
    avgRate: totalQty ? round(totalAmount / totalQty, 4) : 0,
  };
}

export interface DieselMove { date: string; qtyIn: number; qtyOut: number; party: string | null; vehicle: string | null }

/** Diesel report (FrmDieselReport.frm): one row per day of the month, one column per vehicle. The VBA asked for the opening stock; here it is calculated. */
export function dieselRows(month: string, opening: number, moves: DieselMove[]) {
  const vehicles = [...new Set(moves.filter((m) => m.qtyOut).map((m) => m.vehicle ?? 'NOT MENTIONED'))].sort();
  const days = Number(monthRange(month).last.slice(8));
  let balance = opening, cumReceived = opening, cumIssued = 0;
  const rows: ReportRow[] = [];
  for (let d = 1; d <= days; d++) {
    const date = `${month}-${String(d).padStart(2, '0')}`;
    const today = moves.filter((m) => m.date === date);
    const received = round(today.reduce((s, m) => s + m.qtyIn, 0)), issued = round(today.reduce((s, m) => s + m.qtyOut, 0));
    const row: ReportRow = {
      date, party: [...new Set(today.filter((m) => m.qtyIn).map((m) => m.party))].filter(Boolean).join(', ') || null,
      opening: balance, received, cumReceived: (cumReceived = round(cumReceived + received)),
    };
    vehicles.forEach((v, i) => {
      row[`v${i}`] = round(today.filter((m) => (m.vehicle ?? 'NOT MENTIONED') === v).reduce((s, m) => s + m.qtyOut, 0)) || null;
    });
    balance = round(balance + received - issued);
    rows.push({ ...row, issued, cumIssued: (cumIssued = round(cumIssued + issued)), balance });
  }
  return { vehicles, rows };
}

/** Turns (row key, column, value) records into rows with one key per column: c0, c1 ... */
export function crosstab<T>(records: T[], rowOf: (r: T) => ReportRow, colOf: (r: T) => string, valueOf: (r: T) => number, columns: string[]) {
  const rows = new Map<string, ReportRow>();
  for (const r of records) {
    const head = rowOf(r), key = JSON.stringify(head);
    const row = rows.get(key) ?? { ...head, total: 0 };
    const c = `c${columns.indexOf(colOf(r))}`;
    row[c] = round(Number(row[c] ?? 0) + valueOf(r));
    row.total = round(Number(row.total) + valueOf(r));
    rows.set(key, row);
  }
  return [...rows.values()];
}
