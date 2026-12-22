import { ReportRow } from './report.types';

/** Pure row builders for the reports that need more than SQL. */

const round = (value: number, decimals = 3) =>
  Math.round((value + Number.EPSILON) * 10 ** decimals) / 10 ** decimals;

/** First and last day of a month: 2026-02 -> 2026-02-01 and 2026-02-28. */
export function monthRange(month: string) {
  const [year, monthNumber] = month.split('-').map(Number);
  // Day 0 of the next month is the last day of this month.
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return { first: `${month}-01`, last: `${month}-${twoDigits(daysInMonth)}` };
}

const twoDigits = (value: number) => String(value).padStart(2, '0');

/** Months from..to as YYYY-MM. */
export function monthsBetween(from: string, to: string): string[] {
  const lastMonth = to.slice(0, 7);
  const months: string[] = [];
  let [year, month] = from.split('-').map(Number);

  while (`${year}-${twoDigits(month)}` <= lastMonth) {
    months.push(`${year}-${twoDigits(month)}`);
    month++;
    if (month > 12) {
      month = 1;
      year++;
    }
  }
  return months;
}

export interface MonthlyStockInput {
  itemCode: string;
  itemDescription: string;
  unit: string;
  materialHead: string | null;
  prevQty: number;
  prevAmount: number;
  monthQty: number;
  monthAmount: number;
  issued: number;
  materialOut: number;
  returned: number;
}

/**
 * Monthly stock statement (MonthlyStockReport.frm CreateStockSheet). Issues, MON and returns are
 * cumulative to the month end:
 * theoretical stock = total receipts - issues - MON + returns; average rate = total receipt value
 * / total receipt qty.
 */
export function monthlyStockRow(input: MonthlyStockInput): ReportRow | null {
  const totalQty = round(input.prevQty + input.monthQty);
  const totalAmount = round(input.prevAmount + input.monthAmount, 2);
  if (!totalQty && !input.issued && !input.materialOut && !input.returned) return null; // all-zero rows are left out, as in the VBA
  return {
    materialHead: input.materialHead,
    itemCode: input.itemCode,
    itemDescription: input.itemDescription,
    unit: input.unit,
    prevQty: input.prevQty,
    prevAmount: round(input.prevAmount, 2),
    monthQty: input.monthQty,
    monthRate: input.monthQty ? round(input.monthAmount / input.monthQty, 4) : 0,
    monthAmount: round(input.monthAmount, 2),
    totalQty,
    totalAmount,
    issued: input.issued,
    materialOut: input.materialOut,
    returned: input.returned,
    theoretical: round(totalQty - input.issued - input.materialOut + input.returned),
    avgRate: totalQty ? round(totalAmount / totalQty, 4) : 0,
  };
}

export interface DieselMove {
  date: string;
  qtyIn: number;
  qtyOut: number;
  party: string | null;
  vehicle: string | null;
}

const NO_VEHICLE = 'NOT MENTIONED';

/**
 * Diesel report (FrmDieselReport.frm): one row per day of the month, one column per vehicle (v0,
 * v1 ...).
 * The VBA asked for the opening stock; here it is calculated.
 */
export function dieselRows(month: string, opening: number, moves: DieselMove[]) {
  const movesOut = moves.filter((move) => move.qtyOut);
  const vehicles = [...new Set(movesOut.map((move) => move.vehicle ?? NO_VEHICLE))].sort();

  let balance = opening;
  let cumReceived = opening;
  let cumIssued = 0;
  const rows: ReportRow[] = [];

  const daysInMonth = Number(monthRange(month).last.slice(8));
  for (let day = 1; day <= daysInMonth; day++) {
    const date = `${month}-${twoDigits(day)}`;
    const today = moves.filter((move) => move.date === date);
    const received = sumOf(today.map((move) => move.qtyIn));
    const issued = sumOf(today.map((move) => move.qtyOut));
    const parties = new Set(today.filter((move) => move.qtyIn).map((move) => move.party));

    const openingToday = balance;
    cumReceived = round(cumReceived + received);
    cumIssued = round(cumIssued + issued);
    balance = round(balance + received - issued);

    const row: ReportRow = {
      date,
      party: [...parties].filter(Boolean).join(', ') || null,
      opening: openingToday,
      received,
      cumReceived,
      issued,
      cumIssued,
      balance,
    };
    vehicles.forEach((vehicle, index) => {
      const ofVehicle = today.filter((move) => (move.vehicle ?? NO_VEHICLE) === vehicle);
      row[`v${index}`] = sumOf(ofVehicle.map((move) => move.qtyOut)) || null;
    });
    rows.push(row);
  }
  return { vehicles, rows };
}

const sumOf = (quantities: number[]) => round(quantities.reduce((sum, qty) => sum + qty, 0));

/**
 * Turns records into a table with one column per name, like a pivot table in Excel.
 * The columns get the keys c0, c1, c2 ... in the order of `columnNames`; `total` adds them up.
 */
export function crosstab<T>(
  records: T[],
  getRowHead: (record: T) => ReportRow,
  getColumnName: (record: T) => string,
  getValue: (record: T) => number,
  columnNames: string[],
): ReportRow[] {
  const rows = new Map<string, ReportRow>();
  for (const record of records) {
    // Records with the same head (e.g. the same item) are added up in the same row.
    const head = getRowHead(record);
    const rowKey = JSON.stringify(head);
    const row = rows.get(rowKey) ?? { ...head, total: 0 };

    const value = getValue(record);
    const columnKey = `c${columnNames.indexOf(getColumnName(record))}`;
    row[columnKey] = round(Number(row[columnKey] ?? 0) + value);
    row.total = round(Number(row.total) + value);
    rows.set(rowKey, row);
  }
  return [...rows.values()];
}
