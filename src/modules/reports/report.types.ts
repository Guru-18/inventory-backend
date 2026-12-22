export type ColumnType = 'text' | 'date' | 'qty' | 'money' | 'rate' | 'int';

export interface ReportColumn {
  key: string;
  label: string;
  type?: ColumnType; // default text
  total?: boolean; // add up in the total row
  /** Excel only: empty column to fill in by hand, or a formula over other columns, e.g. (c) => `${c('a')}-${c('b')}`. */
  excelOnly?: true | ((cell: (key: string) => string) => string);
}

export type ReportRow = Record<string, string | number | null>;

/** One shape for all reports: the screen, the print and the Excel export are drawn from it. */
export interface Report {
  title: string;
  subtitle: string;
  columns: ReportColumn[];
  rows: ReportRow[];
  totals: ReportRow | null;
  notes: string[];
}

const DECIMALS: Partial<Record<ColumnType, number>> = { qty: 3, money: 2, rate: 4, int: 0 };

export function makeReport(r: Omit<Report, 'totals' | 'notes'> & { notes?: string[] }): Report {
  const totalled = r.columns.filter((c) => c.total && !c.excelOnly);
  const sum = (c: ReportColumn) => {
    const f = 10 ** (DECIMALS[c.type ?? 'text'] ?? 2);
    return Math.round((r.rows.reduce((s, row) => s + Number(row[c.key] ?? 0), 0) + Number.EPSILON) * f) / f;
  };
  return { ...r, notes: r.notes ?? [], totals: totalled.length && r.rows.length ? Object.fromEntries(totalled.map((c) => [c.key, sum(c)])) : null };
}
