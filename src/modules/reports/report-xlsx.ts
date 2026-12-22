import { Workbook } from 'exceljs';
import { ColumnType, Report } from './report.types';

const FORMAT: Partial<Record<ColumnType, string>> = { date: 'dd-mm-yyyy', qty: '#,##0.###', money: '#,##0.00', rate: '#,##0.00##', int: '0' };
const WIDTH: Partial<Record<ColumnType, number>> = { date: 12, qty: 13, money: 16, rate: 12, int: 8 };
export const COMPANY = 'RAMACIVIL INDIA CONSTRUCTION PVT LTD';
const HEAD = 4; // row of the column headings

export async function reportToXlsx(r: Report): Promise<Buffer> {
  const wb = new Workbook();
  const ws = wb.addWorksheet(r.title.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31), {
    views: [{ state: 'frozen', ySplit: HEAD }],
    pageSetup: { paperSize: 9, orientation: r.columns.length > 7 ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: `${HEAD}:${HEAD}` },
  });
  const width = r.columns.length;
  [COMPANY, r.title, r.subtitle].forEach((t, i) => {
    ws.getCell(i + 1, 1).value = t;
    ws.getCell(i + 1, 1).font = { bold: i < 2, size: i ? 11 : 13 };
  });
  const border = { style: 'thin', color: { argb: 'FFBFBFBF' } } as const;
  const box = { top: border, left: border, bottom: border, right: border };
  r.columns.forEach((c, i) => {
    const col = ws.getColumn(i + 1);
    const longest = r.rows.reduce((m, row) => Math.max(m, String(row[c.key] ?? '').length), c.label.length);
    col.width = WIDTH[c.type ?? 'text'] ?? Math.min(50, Math.max(8, longest + 2));
    const cell = ws.getCell(HEAD, i + 1);
    cell.value = c.label;
    cell.font = { bold: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    cell.alignment = { wrapText: true, vertical: 'middle' };
    cell.border = box;
  });
  const letter = (key: string) => ws.getColumn(r.columns.findIndex((c) => c.key === key) + 1).letter;
  r.rows.forEach((row, ri) => {
    const line = ws.getRow(HEAD + 1 + ri);
    r.columns.forEach((c, ci) => {
      const cell = line.getCell(ci + 1);
      const v = row[c.key];
      if (typeof c.excelOnly === 'function') cell.value = { formula: c.excelOnly((k) => `${letter(k)}${line.number}`) };
      else if (v !== null && v !== undefined && !c.excelOnly) cell.value = c.type === 'date' ? new Date(`${v}T00:00:00Z`) : v;
      if (FORMAT[c.type ?? 'text']) cell.numFmt = FORMAT[c.type ?? 'text']!;
      cell.border = box;
    });
  });
  if (r.totals) {
    const line = ws.getRow(HEAD + 1 + r.rows.length);
    for (let i = 1; i <= width; i++) line.getCell(i).border = box;
    r.columns.forEach((c, ci) => {
      if (r.totals![c.key] === undefined) return;
      const l = ws.getColumn(ci + 1).letter;
      line.getCell(ci + 1).value = { formula: `SUM(${l}${HEAD + 1}:${l}${HEAD + r.rows.length})`, result: r.totals![c.key] as number };
      if (FORMAT[c.type ?? 'text']) line.getCell(ci + 1).numFmt = FORMAT[c.type ?? 'text']!;
    });
    if (r.totals[r.columns[0].key] === undefined) line.getCell(1).value = 'TOTAL';
    line.font = { bold: true };
  }
  r.notes.forEach((n, i) => { ws.getCell(HEAD + 3 + r.rows.length + i, 1).value = n; });
  return Buffer.from(await wb.xlsx.writeBuffer());
}
