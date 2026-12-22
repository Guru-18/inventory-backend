import { Cell, Workbook, Worksheet } from 'exceljs';
import { ColumnType, Report, ReportColumn } from './report.types';

/** Excel number format per column type. */
const FORMAT: Partial<Record<ColumnType, string>> = {
  date: 'dd-mm-yyyy',
  qty: '#,##0.###',
  money: '#,##0.00',
  rate: '#,##0.00##',
  int: '0',
};

/** Column width per column type; text columns are as wide as their longest value. */
const WIDTH: Partial<Record<ColumnType, number>> = {
  date: 12,
  qty: 13,
  money: 16,
  rate: 12,
  int: 8,
};
export const COMPANY = 'RAMACIVIL INDIA CONSTRUCTION PVT LTD';

/** Rows 1-3: company, title, subtitle. Row 4: column headings. The data starts below. */
const HEADING_ROW = 4;
const FIRST_DATA_ROW = HEADING_ROW + 1;

const THIN_LINE = { style: 'thin', color: { argb: 'FFBFBFBF' } } as const;
const BORDER = { top: THIN_LINE, left: THIN_LINE, bottom: THIN_LINE, right: THIN_LINE };

/** Draws a report as an Excel file. */
export async function reportToXlsx(report: Report): Promise<Buffer> {
  const workbook = new Workbook();
  // Excel does not allow these characters in a sheet name, nor more than 31 characters.
  const sheetName = report.title.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);
  const sheet = workbook.addWorksheet(sheetName, {
    views: [{ state: 'frozen', ySplit: HEADING_ROW }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: report.columns.length > 7 ? 'landscape' : 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: `${HEADING_ROW}:${HEADING_ROW}`,
    },
  });

  addTitle(sheet, report);
  addHeadings(sheet, report);
  addRows(sheet, report);
  addTotals(sheet, report);
  addNotes(sheet, report);
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

function addTitle(sheet: Worksheet, report: Report) {
  const titleLines = [COMPANY, report.title, report.subtitle];
  titleLines.forEach((text, index) => {
    const cell = sheet.getCell(index + 1, 1);
    cell.value = text;
    cell.font = { bold: index < 2, size: index === 0 ? 13 : 11 };
  });
}

function addHeadings(sheet: Worksheet, report: Report) {
  report.columns.forEach((column, index) => {
    sheet.getColumn(index + 1).width = columnWidth(report, column);

    const cell = sheet.getCell(HEADING_ROW, index + 1);
    cell.value = column.label;
    cell.font = { bold: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    cell.alignment = { wrapText: true, vertical: 'middle' };
    cell.border = BORDER;
  });
}

function columnWidth(report: Report, column: ReportColumn): number {
  const fixedWidth = WIDTH[column.type ?? 'text'];
  if (fixedWidth) return fixedWidth;

  let longest = column.label.length;
  for (const row of report.rows) {
    longest = Math.max(longest, String(row[column.key] ?? '').length);
  }
  return Math.min(50, Math.max(8, longest + 2));
}

function addRows(sheet: Worksheet, report: Report) {
  /** Excel letter of a report column: 'qty' -> 'H' */
  const columnLetter = (key: string) => {
    const index = report.columns.findIndex((column) => column.key === key);
    return sheet.getColumn(index + 1).letter;
  };

  report.rows.forEach((row, rowIndex) => {
    const rowNumber = FIRST_DATA_ROW + rowIndex;
    report.columns.forEach((column, columnIndex) => {
      const cell = sheet.getRow(rowNumber).getCell(columnIndex + 1);
      const value = row[column.key];

      if (typeof column.excelOnly === 'function') {
        cell.value = { formula: column.excelOnly((key) => `${columnLetter(key)}${rowNumber}`) };
      } else if (value !== null && value !== undefined && !column.excelOnly) {
        cell.value = column.type === 'date' ? new Date(`${value}T00:00:00Z`) : value;
      }
      setNumberFormat(cell, column);
      cell.border = BORDER;
    });
  });
}

function addTotals(sheet: Worksheet, report: Report) {
  const totals = report.totals;
  if (!totals) return;

  const lastDataRow = HEADING_ROW + report.rows.length;
  const totalRow = sheet.getRow(lastDataRow + 1);
  report.columns.forEach((_, index) => {
    totalRow.getCell(index + 1).border = BORDER;
  });

  report.columns.forEach((column, index) => {
    if (totals[column.key] === undefined) return;
    const letter = sheet.getColumn(index + 1).letter;
    const cell = totalRow.getCell(index + 1);
    cell.value = {
      formula: `SUM(${letter}${FIRST_DATA_ROW}:${letter}${lastDataRow})`,
      result: totals[column.key] as number,
    };
    setNumberFormat(cell, column);
  });

  const isFirstColumnFree = totals[report.columns[0].key] === undefined;
  if (isFirstColumnFree) totalRow.getCell(1).value = 'TOTAL';
  totalRow.font = { bold: true };
}

/** The notes are below the table, after the total row and an empty row. */
function addNotes(sheet: Worksheet, report: Report) {
  const firstNoteRow = HEADING_ROW + report.rows.length + 3;
  report.notes.forEach((note, index) => {
    sheet.getCell(firstNoteRow + index, 1).value = note;
  });
}

function setNumberFormat(cell: Cell, column: ReportColumn) {
  const format = FORMAT[column.type ?? 'text'];
  if (format) cell.numFmt = format;
}
