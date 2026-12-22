import { BadRequestException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { round4 } from '../utils/calc/round';
import { norm } from '../utils/helpers/text';
import { formatDate, getDateRange, getMonth } from './report-inputs';
import { findReportItem } from './report-item';
import { makeReport, Report, ReportColumn, ReportRow } from './report.types';
import { GetReportDto } from './dto/get-report.dto';

/** Vendor ledger, cumulative receipt and item rate ledger: everything about bought material. */
@Injectable()
export class PurchaseReportsService {
  constructor(private readonly dataSource: DataSource) {}

  /** Reports > Vendor ledger (Ledgers.bas:181 GenerateVendorLedger). */
  async vendorLedger(user: AuthUser, query: GetReportDto): Promise<Report> {
    const { from, to, text } = getDateRange(query);
    if (!query.supplier) throw new BadRequestException('Select a supplier');
    const supplier = norm(query.supplier);
    const rows = await this.dataSource.query(
      `SELECT to_char(r.date, 'YYYY-MM-DD') AS date,
              r.rv_no AS "rvNo",
              l.item_code AS "itemCode",
              l.item_description AS item,
              l.unit,
              r.challan_no AS challan,
              r.invoice_no AS invoice,
              l.accepted_qty::float AS qty,
              l.rate::float AS rate,
              l.amount::float AS amount,
              (l.cgst_amount + l.sgst_amount + l.igst_amount)::float AS gst,
              l.line_total::float AS gross
         FROM receipt r
         JOIN receipt_line l ON l.receipt_id = r.id
        WHERE r.site_id = $1 AND r.date BETWEEN $2 AND $3
          AND (r.supplier_name = $4 OR r.supplier_id = (SELECT id FROM supplier WHERE name = $4))
        ORDER BY r.date, r.rv_no, l.line_no`,
      [user.siteId, from, to, supplier],
    );
    return makeReport({
      title: 'VENDOR LEDGER',
      subtitle: `${supplier} - ${user.siteName} - ${text}`,
      columns: [
        { key: 'date', label: 'Date', type: 'date' },
        { key: 'rvNo', label: 'RV no', type: 'int' },
        { key: 'itemCode', label: 'Item code' },
        { key: 'item', label: 'Item' },
        { key: 'challan', label: 'Challan' },
        { key: 'invoice', label: 'Invoice' },
        { key: 'unit', label: 'Unit' },
        { key: 'qty', label: 'Accepted qty', type: 'qty', total: true },
        { key: 'rate', label: 'Rate', type: 'rate' },
        { key: 'amount', label: 'Amount', type: 'money', total: true },
        { key: 'gst', label: 'GST', type: 'money', total: true },
        { key: 'gross', label: 'Gross amount', type: 'money', total: true },
      ],
      rows,
    });
  }

  /**
   * Reports > Cumulative receipt (cumReceipt.frm): till last month, this month and total, with
   * stored amounts.
   */
  async cumulativeReceipt(user: AuthUser, query: GetReportDto): Promise<Report> {
    const { first, last } = getMonth(query);
    const sums = [
      this.sumColumns('prev', 'r.date < $2'),
      this.sumColumns('month', 'r.date >= $2'),
      this.sumColumns('total', 'TRUE'),
    ].join(',\n');

    const rows = await this.dataSource.query(
      `SELECT l.item_code AS "itemCode",
              MAX(COALESCE(it.description, l.item_description)) AS item,
              MAX(COALESCE(it.unit, l.unit)) AS unit,
              ${sums}
         FROM receipt r
         JOIN receipt_line l ON l.receipt_id = r.id
         LEFT JOIN item it ON it.code = l.item_code
        WHERE r.site_id = $1 AND r.date <= $3
        GROUP BY l.item_code
        ORDER BY 2`,
      [user.siteId, first, last],
    );
    return makeReport({
      title: 'CUMULATIVE RECEIPT',
      subtitle: `${user.siteName} - ${formatDate(first)} to ${formatDate(last)}`,
      columns: [
        { key: 'itemCode', label: 'Item code' },
        { key: 'item', label: 'Item' },
        { key: 'unit', label: 'Unit' },
        ...this.periodColumns('prev', 'Till last month'),
        ...this.periodColumns('month', 'This month'),
        ...this.periodColumns('total', 'Total'),
      ],
      rows: rows.map((row: ReportRow) => ({
        ...row,
        avgRate: row.monthQty ? round4(Number(row.monthAmount) / Number(row.monthQty)) : 0,
      })),
    });
  }

  /**
   * SQL that adds up quantity, amount, taxes and gross for one period, e.g. "prevQty",
   * "prevAmount" ...
   */
  private sumColumns(period: string, condition: string): string {
    const columns = [
      ['Qty', 'stock_qty'],
      ['Amount', 'amount'],
      ['Cgst', 'cgst_amount'],
      ['Sgst', 'sgst_amount'],
      ['Igst', 'igst_amount'],
      ['Gross', 'line_total'],
    ];
    return columns
      .map(
        ([name, dbColumn]) =>
          `COALESCE(SUM(l.${dbColumn}) FILTER (WHERE ${condition}), 0)::float AS "${period}${name}"`,
      )
      .join(',\n');
  }

  /** The report columns of one period. "This month" also has an average rate. */
  private periodColumns(period: string, label: string): ReportColumn[] {
    const columns: ReportColumn[] = [{ key: `${period}Qty`, label: `${label}: qty`, type: 'qty' }];
    if (period === 'month') {
      columns.push({ key: 'avgRate', label: `${label}: average rate`, type: 'rate' });
    }
    columns.push(
      { key: `${period}Amount`, label: `${label}: amount`, type: 'money', total: true },
      { key: `${period}Cgst`, label: `${label}: CGST`, type: 'money', total: true },
      { key: `${period}Sgst`, label: `${label}: SGST`, type: 'money', total: true },
      { key: `${period}Igst`, label: `${label}: IGST`, type: 'money', total: true },
      { key: `${period}Gross`, label: `${label}: gross`, type: 'money', total: true },
    );
    return columns;
  }

  /** Purchase > Item rate ledger, all sites (Ledgers.bas:349 Item_Rate_Ledger). */
  async rateLedger(query: GetReportDto): Promise<Report> {
    const { from, to, text } = getDateRange(query);
    const item = await findReportItem(this.dataSource, query.item);
    const rows = await this.dataSource.query(
      `SELECT to_char(r.date, 'YYYY-MM-DD') AS date,
              s.name AS site,
              r.supplier_name AS supplier,
              r.rv_no AS "rvNo",
              r.invoice_no AS invoice,
              l.make,
              l.size,
              l.unit,
              l.accepted_qty::float AS qty,
              l.rate::float AS rate,
              l.discount_pct::float AS discount,
              ROUND(l.rate * (1 - l.discount_pct / 100), 4)::float AS "netRate",
              l.amount::float AS amount
         FROM receipt r
         JOIN receipt_line l ON l.receipt_id = r.id
         JOIN site s ON s.id = r.site_id
        WHERE l.item_code = $1 AND r.date BETWEEN $2 AND $3
        ORDER BY r.date DESC, r.rv_no DESC`,
      [item.code, from, to],
    );
    return makeReport({
      title: 'ITEM RATE LEDGER',
      subtitle: `${item.code} ${item.description} - All sites - ${text}`,
      columns: [
        { key: 'date', label: 'Date', type: 'date' },
        { key: 'site', label: 'Site' },
        { key: 'supplier', label: 'Supplier' },
        { key: 'rvNo', label: 'RV no', type: 'int' },
        { key: 'invoice', label: 'Invoice' },
        { key: 'make', label: 'Make' },
        { key: 'size', label: 'Size' },
        { key: 'unit', label: 'Unit' },
        { key: 'qty', label: 'Qty', type: 'qty', total: true },
        { key: 'rate', label: 'Rate', type: 'rate' },
        { key: 'discount', label: 'Disc %', type: 'qty' },
        { key: 'netRate', label: 'Net rate', type: 'rate' },
        { key: 'amount', label: 'Amount', type: 'money', total: true },
      ],
      rows,
    });
  }
}
