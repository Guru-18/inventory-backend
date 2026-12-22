import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { round3 } from '../utils/calc/round';
import { todayIst } from '../utils/helpers/text';
import { MOVEMENTS_SQL, StockService } from '../stock/stock.service';
import { UserRole } from '../utils/common/enum/user-role.enum';
import { formatDate, getDateRange, getMonth } from './report-inputs';
import { findReportItem } from './report-item';
import { DieselMove, dieselRows, monthlyStockRow } from './report-rules';
import { makeReport, Report, ReportColumn, ReportRow } from './report.types';
import { GetReportDto } from './dto/get-report.dto';

/** How the kinds of movement are named on the item ledger. */
const KIND_NAMES: Record<string, string> = {
  RECEIPT: 'MRN',
  ISSUE: 'ISSUE',
  ISSUE_RETURN: 'RETURN',
  MATERIAL_OUT: 'MON',
};

type DieselMovement = DieselMove & { kind: string };

/** Monthly stock, stock report, item ledger and diesel report of the working site. */
@Injectable()
export class StockReportsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly stock: StockService,
  ) {}

  /**
   * Reports > Monthly stock (MonthlyStockReport.frm). Receipt value = accepted qty x rate, before
   * discount and GST, as in the VBA.
   */
  async monthlyStock(user: AuthUser, query: GetReportDto): Promise<Report> {
    const { first, last } = getMonth(query);
    const rows = await this.dataSource.query(
      `-- all movements up to the end of the month; receipts with their value
       WITH mv AS (
         SELECT l.item_code, l.item_description, l.unit, r.date,
                'R' AS kind,
                l.stock_qty AS qty,
                l.accepted_qty * l.rate AS amount
           FROM receipt r
           JOIN receipt_line l ON l.receipt_id = r.id
          WHERE r.site_id = $1 AND r.date <= $3
         UNION ALL
         SELECT m.item_code, m.item_description, m.unit, m.date,
                m.kind,
                m.qty_in + m.qty_out,
                0
           FROM (${MOVEMENTS_SQL}) m
          WHERE m.kind <> 'RECEIPT' AND m.site_id = $1 AND m.date <= $3
       )
       -- one row per item; FILTER adds up only the rows that match its condition
       SELECT mv.item_code AS "itemCode",
              MAX(COALESCE(it.description, mv.item_description)) AS "itemDescription",
              MAX(COALESCE(it.unit, mv.unit)) AS unit,
              MAX(it.material_head) AS "materialHead",
              COALESCE(SUM(qty)    FILTER (WHERE kind = 'R' AND date < $2), 0)::float  AS "prevQty",
              COALESCE(SUM(amount) FILTER (WHERE kind = 'R' AND date < $2), 0)::float  AS "prevAmount",
              COALESCE(SUM(qty)    FILTER (WHERE kind = 'R' AND date >= $2), 0)::float AS "monthQty",
              COALESCE(SUM(amount) FILTER (WHERE kind = 'R' AND date >= $2), 0)::float AS "monthAmount",
              COALESCE(SUM(qty)    FILTER (WHERE kind = 'ISSUE'), 0)::float            AS issued,
              COALESCE(SUM(qty)    FILTER (WHERE kind = 'MATERIAL_OUT'), 0)::float     AS "materialOut",
              COALESCE(SUM(qty)    FILTER (WHERE kind = 'ISSUE_RETURN'), 0)::float     AS returned
         FROM mv
         LEFT JOIN item it ON it.code = mv.item_code
        GROUP BY mv.item_code
        ORDER BY 4 NULLS LAST, 2`,
      [user.siteId, first, last],
    );
    return makeReport({
      title: 'MONTHLY STOCK STATEMENT',
      subtitle: `${user.siteName} - ${formatDate(first)} to ${formatDate(last)}`,
      columns: [
        { key: 'materialHead', label: 'Material head' },
        { key: 'itemCode', label: 'Item code' },
        { key: 'itemDescription', label: 'Description' },
        { key: 'unit', label: 'Unit' },
        { key: 'prevQty', label: 'Received till last month', type: 'qty' },
        { key: 'prevAmount', label: 'Value till last month', type: 'money', total: true },
        { key: 'monthQty', label: 'Received this month', type: 'qty' },
        { key: 'monthRate', label: 'Rate this month', type: 'rate' },
        { key: 'monthAmount', label: 'Value this month', type: 'money', total: true },
        { key: 'totalQty', label: 'Total received', type: 'qty' },
        { key: 'totalAmount', label: 'Total value', type: 'money', total: true },
        { key: 'issued', label: 'Issued', type: 'qty' },
        { key: 'materialOut', label: 'MON', type: 'qty' },
        { key: 'returned', label: 'Returned', type: 'qty' },
        { key: 'theoretical', label: 'Theoretical stock', type: 'qty' },
        { key: 'avgRate', label: 'Average rate', type: 'rate' },
        { key: 'physical', label: 'Physical stock', type: 'qty', excelOnly: true },
        {
          key: 'physicalValue',
          label: 'Physical value',
          type: 'money',
          excelOnly: (cellOf) =>
            `IF(${cellOf('physical')}="","",${cellOf('physical')}*${cellOf('avgRate')})`,
        },
        {
          key: 'diffQty',
          label: 'Difference qty',
          type: 'qty',
          excelOnly: (cellOf) =>
            `IF(${cellOf('physical')}="","",${cellOf('physical')}-${cellOf('theoretical')})`,
        },
        {
          key: 'diffValue',
          label: 'Difference value',
          type: 'money',
          excelOnly: (cellOf) =>
            `IF(${cellOf('physical')}="","",${cellOf('diffQty')}*${cellOf('avgRate')})`,
        },
      ],
      rows: rows.map(monthlyStockRow).filter(Boolean) as ReportRow[],
      notes: [
        'Issued, MON and returned are totals up to the end of the month. The Excel file has a column to enter the physical stock.',
      ],
    });
  }

  /** Reports > Stock report, for the Excel export of that screen. */
  async stockReport(user: AuthUser, query: GetReportDto): Promise<Report> {
    const allSites = query.scope === 'all' && user.role !== UserRole.USER;
    const asOn = query.asOn ?? todayIst();
    const rows = await this.stock.stockAsOn(allSites ? null : user.siteId, asOn, query.q);
    return makeReport({
      title: 'STOCK REPORT',
      subtitle: `${allSites ? 'All sites' : user.siteName} - as on ${formatDate(asOn)}`,
      columns: [
        { key: 'itemCode', label: 'Item code' },
        { key: 'itemDescription', label: 'Description' },
        { key: 'unit', label: 'Unit' },
        { key: 'materialHead', label: 'Material head' },
        { key: 'received', label: 'Received', type: 'qty' },
        { key: 'materialOut', label: 'MON', type: 'qty' },
        { key: 'issued', label: 'Issued', type: 'qty' },
        { key: 'returned', label: 'Returned', type: 'qty' },
        { key: 'balance', label: 'Balance', type: 'qty' },
      ],
      rows: rows as unknown as ReportRow[],
    });
  }

  /** Reports > Item ledger: opening stock, every movement and the running balance. */
  async itemLedger(user: AuthUser, query: GetReportDto): Promise<Report> {
    const { from, to, text } = getDateRange(query);
    const item = await findReportItem(this.dataSource, query.item);
    const ledger = await this.stock.itemLedger(user.siteId, item.code, from, to);
    return makeReport({
      title: 'ITEM LEDGER',
      subtitle: `${item.code} ${item.description} (${item.unit}) - ${user.siteName} - ${text}`,
      columns: [
        { key: 'date', label: 'Date', type: 'date' },
        { key: 'kind', label: 'Type' },
        { key: 'docNo', label: 'Doc no' },
        { key: 'party', label: 'Party / issued to' },
        { key: 'qtyIn', label: 'In', type: 'qty', total: true },
        { key: 'qtyOut', label: 'Out', type: 'qty', total: true },
        { key: 'balance', label: 'Balance', type: 'qty' },
      ],
      rows: [
        { kind: 'OPENING', balance: ledger.opening },
        ...ledger.lines.map((line) => ({ ...line, kind: KIND_NAMES[line.kind] ?? line.kind })),
      ] as ReportRow[],
    });
  }

  /**
   * Reports > Diesel (FrmDieselReport.frm): every item named DIESEL. Slips without a vehicle no go
   * under their tower (the store wrote JCB, DG SET ... there).
   */
  async diesel(user: AuthUser, query: GetReportDto): Promise<Report> {
    const { month, first, last } = getMonth(query);
    const movements: DieselMovement[] = await this.dataSource.query(
      `SELECT to_char(mv.date, 'YYYY-MM-DD') AS date,
              mv.qty_in::float AS "qtyIn",
              mv.qty_out::float AS "qtyOut",
              mv.party,
              COALESCE(i.vehicle_machine_no, i.tower_name) AS vehicle,
              mv.kind
         FROM (${MOVEMENTS_SQL}) mv
         LEFT JOIN issue i
           ON mv.kind = 'ISSUE' AND i.site_id = mv.site_id AND i.slip_no::text = mv.doc_no
        WHERE mv.site_id = $1 AND mv.item_description = 'DIESEL' AND mv.date <= $2`,
      [user.siteId, last],
    );

    // Everything before this month makes the opening stock.
    const earlier = movements.filter((movement) => movement.date < first);
    const opening = round3(
      earlier.reduce((sum, movement) => sum + movement.qtyIn - movement.qtyOut, 0),
    );

    const thisMonth = movements
      .filter((movement) => movement.date >= first)
      .map((movement) => ({
        ...movement,
        vehicle: movement.kind === 'MATERIAL_OUT' ? 'SENT OUT (MON)' : movement.vehicle,
      }));
    const { vehicles, rows } = dieselRows(month, opening, thisMonth);

    const notes = ['Slips without a vehicle number are shown under their tower / place.'];
    if (opening < 0) {
      notes.push(
        'The opening stock is negative: more diesel is issued than received in the saved entries. Check the MRNs of earlier months.',
      );
    }

    return makeReport({
      title: 'DIESEL REPORT',
      subtitle: `${user.siteName} - ${formatDate(first)} to ${formatDate(last)}`,
      columns: [
        { key: 'date', label: 'Date', type: 'date' },
        { key: 'party', label: 'Party' },
        { key: 'opening', label: 'Opening', type: 'qty' },
        { key: 'received', label: 'Received', type: 'qty', total: true },
        { key: 'cumReceived', label: 'Cum. received (incl. opening)', type: 'qty' },
        ...vehicles.map((vehicle, index): ReportColumn => ({
          key: `v${index}`,
          label: vehicle,
          type: 'qty',
          total: true,
        })),
        { key: 'issued', label: 'Total issue', type: 'qty', total: true },
        { key: 'cumIssued', label: 'Cum. issue', type: 'qty' },
        { key: 'balance', label: 'Balance', type: 'qty' },
      ],
      rows,
      notes,
    });
  }
}
