export type ColumnType = 'text' | 'date' | 'qty' | 'money' | 'rate' | 'int';

export interface ReportColumn {
  key: string;
  label: string;
  type?: ColumnType; // default text
  total?: boolean; // add up in the total row
  /**
   * Excel only: empty column to fill in by hand, or a formula over other columns, e.g. (c) =>
   * `${c('a')}-${c('b')}`.
   */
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

/** Completes a report: adds the total row and an empty list of notes when there are none. */
export function makeReport(
  report: Omit<Report, 'totals' | 'notes'> & { notes?: string[] },
): Report {
  const totalColumns = report.columns.filter((column) => column.total && !column.excelOnly);

  let totals: ReportRow | null = null;
  if (totalColumns.length && report.rows.length) {
    totals = {};
    for (const column of totalColumns) totals[column.key] = sumColumn(report.rows, column);
  }
  return { ...report, notes: report.notes ?? [], totals };
}

function sumColumn(rows: ReportRow[], column: ReportColumn): number {
  const sum = rows.reduce((total, row) => total + Number(row[column.key] ?? 0), 0);
  const factor = 10 ** (DECIMALS[column.type ?? 'text'] ?? 2);
  return Math.round((sum + Number.EPSILON) * factor) / factor;
}
