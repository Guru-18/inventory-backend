import { BadRequestException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AuthUser } from '../../common/auth/roles.decorator';
import { RentalMovement, rentStatement } from '../../common/calc/rental-calc';
import { norm, todayIst } from '../../common/text';
import { Item } from '../items/item.entity';
import { MOVEMENTS_SQL, StockService } from '../stock/stock.service';
import { Role } from '../users/user.entity';
import { crosstab, dieselRows, monthlyStockRow, monthRange, monthsBetween } from './report-rules';
import { makeReport, Report, ReportColumn, ReportRow } from './report.types';
import type { ReportQuery } from './reports.module';

const dmy = (d: string) => d.split('-').reverse().join('-');
const KIND: Record<string, string> = { RECEIPT: 'MRN', ISSUE: 'ISSUE', ISSUE_RETURN: 'RETURN', MATERIAL_OUT: 'MON' };
/** Issue and return lines of contractors as one list; returns count with the accepted qty. */
const CONTRACTOR_SQL = `
  SELECT i.site_id, i.date, 'ISSUE' AS kind, i.slip_no, i.issue_type AS type, i.contractor_name, l.item_code, l.item_description, l.unit,
         l.qty_issued AS issued, 0::numeric AS returned, l.total_debit_amount AS debit, 0::numeric AS credit
    FROM issue i JOIN issue_line l ON l.issue_id = i.id
  UNION ALL
  SELECT r.site_id, r.date, 'RETURN', r.slip_no, r.return_type, r.contractor_name, l.item_code, l.item_description, l.unit,
         0, l.qty_accepted, 0, l.total_amount
    FROM issue_return r JOIN issue_return_line l ON l.issue_return_id = r.id`;

/** All reports of the legacy ribbon. Every one is for the working site, except the rate ledger (all sites, purchasers only). */
@Injectable()
export class ReportsService {
  constructor(private readonly ds: DataSource, private readonly stock: StockService) {}

  private range(q: ReportQuery) {
    if (!q.from || !q.to) throw new BadRequestException('Select the from and to dates');
    if (q.from > q.to) throw new BadRequestException('The from date is after the to date');
    return { from: q.from, to: q.to, text: `From ${dmy(q.from)} to ${dmy(q.to)}` };
  }

  private month(q: ReportQuery) {
    if (!q.month) throw new BadRequestException('Select the month');
    return { month: q.month, ...monthRange(q.month) };
  }

  private async item(code?: string) {
    if (!code) throw new BadRequestException('Select an item');
    const item = await this.ds.getRepository(Item).findOneBy({ code: norm(code) });
    if (!item) throw new BadRequestException(`Item ${code} not found`);
    return item;
  }

  /** Reports > Monthly stock (MonthlyStockReport.frm). Receipt value = accepted qty x rate, before discount and GST, as in the VBA. */
  async monthlyStock(u: AuthUser, q: ReportQuery): Promise<Report> {
    const { first, last } = this.month(q);
    const rows = await this.ds.query(
      `WITH mv AS (
         SELECT l.item_code, l.item_description, l.unit, r.date, 'R' AS kind, l.stock_qty AS qty, l.accepted_qty * l.rate AS amount
           FROM receipt r JOIN receipt_line l ON l.receipt_id = r.id WHERE r.site_id = $1 AND r.date <= $3
         UNION ALL
         SELECT m.item_code, m.item_description, m.unit, m.date, m.kind, m.qty_in + m.qty_out, 0
           FROM (${MOVEMENTS_SQL}) m WHERE m.kind <> 'RECEIPT' AND m.site_id = $1 AND m.date <= $3)
       SELECT mv.item_code AS "itemCode", MAX(COALESCE(it.description, mv.item_description)) AS "itemDescription",
              MAX(COALESCE(it.unit, mv.unit)) AS unit, MAX(it.material_head) AS "materialHead",
              COALESCE(SUM(qty) FILTER (WHERE kind = 'R' AND date < $2), 0)::float AS "prevQty",
              COALESCE(SUM(amount) FILTER (WHERE kind = 'R' AND date < $2), 0)::float AS "prevAmount",
              COALESCE(SUM(qty) FILTER (WHERE kind = 'R' AND date >= $2), 0)::float AS "monthQty",
              COALESCE(SUM(amount) FILTER (WHERE kind = 'R' AND date >= $2), 0)::float AS "monthAmount",
              COALESCE(SUM(qty) FILTER (WHERE kind = 'ISSUE'), 0)::float AS issued,
              COALESCE(SUM(qty) FILTER (WHERE kind = 'MATERIAL_OUT'), 0)::float AS "materialOut",
              COALESCE(SUM(qty) FILTER (WHERE kind = 'ISSUE_RETURN'), 0)::float AS returned
         FROM mv LEFT JOIN item it ON it.code = mv.item_code
        GROUP BY mv.item_code ORDER BY 4 NULLS LAST, 2`,
      [u.siteId, first, last],
    );
    return makeReport({
      title: 'MONTHLY STOCK STATEMENT', subtitle: `${u.siteName} - ${dmy(first)} to ${dmy(last)}`,
      columns: [
        { key: 'materialHead', label: 'Material head' }, { key: 'itemCode', label: 'Item code' }, { key: 'itemDescription', label: 'Description' }, { key: 'unit', label: 'Unit' },
        { key: 'prevQty', label: 'Received till last month', type: 'qty' }, { key: 'prevAmount', label: 'Value till last month', type: 'money', total: true },
        { key: 'monthQty', label: 'Received this month', type: 'qty' }, { key: 'monthRate', label: 'Rate this month', type: 'rate' }, { key: 'monthAmount', label: 'Value this month', type: 'money', total: true },
        { key: 'totalQty', label: 'Total received', type: 'qty' }, { key: 'totalAmount', label: 'Total value', type: 'money', total: true },
        { key: 'issued', label: 'Issued', type: 'qty' }, { key: 'materialOut', label: 'MON', type: 'qty' }, { key: 'returned', label: 'Returned', type: 'qty' },
        { key: 'theoretical', label: 'Theoretical stock', type: 'qty' }, { key: 'avgRate', label: 'Average rate', type: 'rate' },
        { key: 'physical', label: 'Physical stock', type: 'qty', excelOnly: true },
        { key: 'physicalValue', label: 'Physical value', type: 'money', excelOnly: (c) => `IF(${c('physical')}="","",${c('physical')}*${c('avgRate')})` },
        { key: 'diffQty', label: 'Difference qty', type: 'qty', excelOnly: (c) => `IF(${c('physical')}="","",${c('physical')}-${c('theoretical')})` },
        { key: 'diffValue', label: 'Difference value', type: 'money', excelOnly: (c) => `IF(${c('physical')}="","",${c('diffQty')}*${c('avgRate')})` },
      ],
      rows: rows.map(monthlyStockRow).filter(Boolean) as ReportRow[],
      notes: ['Issued, MON and returned are totals up to the end of the month. The Excel file has a column to enter the physical stock.'],
    });
  }

  /** Reports > Vendor ledger (Ledgers.bas:181 GenerateVendorLedger). */
  async vendorLedger(u: AuthUser, q: ReportQuery): Promise<Report> {
    const { from, to, text } = this.range(q);
    if (!q.supplier) throw new BadRequestException('Select a supplier');
    const supplier = norm(q.supplier);
    const rows = await this.ds.query(
      `SELECT to_char(r.date, 'YYYY-MM-DD') AS date, r.rv_no AS "rvNo", l.item_code AS "itemCode", l.item_description AS item, l.unit, r.challan_no AS challan, r.invoice_no AS invoice,
              l.accepted_qty::float AS qty, l.rate::float AS rate, l.amount::float AS amount,
              (l.cgst_amount + l.sgst_amount + l.igst_amount)::float AS gst, l.line_total::float AS gross
         FROM receipt r JOIN receipt_line l ON l.receipt_id = r.id
        WHERE r.site_id = $1 AND r.date BETWEEN $2 AND $3
          AND (r.supplier_name = $4 OR r.supplier_id = (SELECT id FROM supplier WHERE name = $4))
        ORDER BY r.date, r.rv_no, l.line_no`,
      [u.siteId, from, to, supplier],
    );
    return makeReport({
      title: 'VENDOR LEDGER', subtitle: `${supplier} - ${u.siteName} - ${text}`,
      columns: [
        { key: 'date', label: 'Date', type: 'date' }, { key: 'rvNo', label: 'RV no', type: 'int' }, { key: 'itemCode', label: 'Item code' }, { key: 'item', label: 'Item' },
        { key: 'challan', label: 'Challan' }, { key: 'invoice', label: 'Invoice' }, { key: 'unit', label: 'Unit' }, { key: 'qty', label: 'Accepted qty', type: 'qty', total: true },
        { key: 'rate', label: 'Rate', type: 'rate' }, { key: 'amount', label: 'Amount', type: 'money', total: true }, { key: 'gst', label: 'GST', type: 'money', total: true },
        { key: 'gross', label: 'Gross amount', type: 'money', total: true },
      ],
      rows,
    });
  }

  /** Reports > Cumulative receipt (cumReceipt.frm): till last month, this month and total, with stored amounts. */
  async cumulativeReceipt(u: AuthUser, q: ReportQuery): Promise<Report> {
    const { first, last } = this.month(q);
    const sums = [['prev', 'r.date < $2'], ['month', 'r.date >= $2'], ['total', 'TRUE']].map(([p, cond]) =>
      [['Qty', 'stock_qty'], ['Amount', 'amount'], ['Cgst', 'cgst_amount'], ['Sgst', 'sgst_amount'], ['Igst', 'igst_amount'], ['Gross', 'line_total']]
        .map(([n, c]) => `COALESCE(SUM(l.${c}) FILTER (WHERE ${cond}), 0)::float AS "${p}${n}"`).join(', ')).join(', ');
    const rows = await this.ds.query(
      `SELECT l.item_code AS "itemCode", MAX(COALESCE(it.description, l.item_description)) AS item, MAX(COALESCE(it.unit, l.unit)) AS unit, ${sums}
         FROM receipt r JOIN receipt_line l ON l.receipt_id = r.id LEFT JOIN item it ON it.code = l.item_code
        WHERE r.site_id = $1 AND r.date <= $3 GROUP BY l.item_code ORDER BY 2`,
      [u.siteId, first, last],
    );
    const group = (p: string, label: string): ReportColumn[] => [
      { key: `${p}Qty`, label: `${label}: qty`, type: 'qty' },
      ...(p === 'month' ? [{ key: 'avgRate', label: `${label}: average rate`, type: 'rate' } as ReportColumn] : []),
      ...(['Amount', 'Cgst', 'Sgst', 'Igst', 'Gross'] as const).map((k): ReportColumn => (
        { key: `${p}${k}`, label: `${label}: ${k === 'Amount' || k === 'Gross' ? k.toLowerCase() : k.toUpperCase()}`, type: 'money', total: true })),
    ];
    return makeReport({
      title: 'CUMULATIVE RECEIPT', subtitle: `${u.siteName} - ${dmy(first)} to ${dmy(last)}`,
      columns: [{ key: 'itemCode', label: 'Item code' }, { key: 'item', label: 'Item' }, { key: 'unit', label: 'Unit' },
        ...group('prev', 'Till last month'), ...group('month', 'This month'), ...group('total', 'Total')],
      rows: rows.map((r: ReportRow) => ({ ...r, avgRate: r.monthQty ? Math.round((Number(r.monthAmount) / Number(r.monthQty)) * 1e4) / 1e4 : 0 })),
    });
  }

  private contractorFilter(q: ReportQuery) {
    return { name: q.contractor ? norm(q.contractor) : null, text: q.contractor ? norm(q.contractor) : 'All contractors' };
  }

  /** Reports > Contractor ledger (FrmContractorLedger.frm): issued, returned and balance per item. */
  async contractorLedger(u: AuthUser, q: ReportQuery): Promise<Report> {
    const { from, to, text } = this.range(q);
    const c = this.contractorFilter(q);
    const rows = await this.ds.query(
      `SELECT COALESCE(contractor_name, 'NOT MENTIONED') AS contractor, item_code AS "itemCode", MAX(item_description) AS item, MAX(unit) AS unit,
              SUM(issued)::float AS issued, SUM(returned)::float AS returned, SUM(issued - returned)::float AS balance,
              SUM(debit)::float AS debit, SUM(credit)::float AS credit, SUM(debit - credit)::float AS net
         FROM (${CONTRACTOR_SQL}) x WHERE site_id = $1 AND date BETWEEN $2 AND $3 AND ($4::text IS NULL OR contractor_name = $4)
        GROUP BY 1, 2 ORDER BY 1, 3`,
      [u.siteId, from, to, c.name],
    );
    return makeReport({
      title: 'CONTRACTOR LEDGER', subtitle: `${c.text} - ${u.siteName} - ${text}`,
      columns: [
        { key: 'contractor', label: 'Contractor' }, { key: 'itemCode', label: 'Item code' }, { key: 'item', label: 'Item' }, { key: 'unit', label: 'Unit' },
        { key: 'issued', label: 'Issued', type: 'qty' }, { key: 'returned', label: 'Returned', type: 'qty' }, { key: 'balance', label: 'Balance', type: 'qty' },
        { key: 'debit', label: 'Debit', type: 'money', total: true }, { key: 'credit', label: 'Credit', type: 'money', total: true }, { key: 'net', label: 'Net debit', type: 'money', total: true },
      ],
      rows,
    });
  }

  /** The slips behind the contractor ledger. */
  async contractorDetail(u: AuthUser, q: ReportQuery): Promise<Report> {
    const { from, to, text } = this.range(q);
    if (!q.contractor) throw new BadRequestException('Select a contractor');
    const c = this.contractorFilter(q);
    const rows = await this.ds.query(
      `SELECT to_char(date, 'YYYY-MM-DD') AS date, kind, slip_no AS "slipNo", type, item_code AS "itemCode", item_description AS item, unit,
              NULLIF(issued, 0)::float AS issued, NULLIF(returned, 0)::float AS returned, debit::float, credit::float
         FROM (${CONTRACTOR_SQL}) x WHERE site_id = $1 AND x.date BETWEEN $2 AND $3 AND contractor_name = $4 ORDER BY x.date, kind, slip_no`,
      [u.siteId, from, to, c.name],
    );
    return makeReport({
      title: 'CONTRACTOR LEDGER - DETAILED', subtitle: `${c.text} - ${u.siteName} - ${text}`,
      columns: [
        { key: 'date', label: 'Date', type: 'date' }, { key: 'kind', label: 'Slip' }, { key: 'slipNo', label: 'Slip no', type: 'int' }, { key: 'type', label: 'Type' },
        { key: 'itemCode', label: 'Item code' }, { key: 'item', label: 'Item' }, { key: 'unit', label: 'Unit' },
        { key: 'issued', label: 'Issued', type: 'qty' }, { key: 'returned', label: 'Returned', type: 'qty' },
        { key: 'debit', label: 'Debit', type: 'money', total: true }, { key: 'credit', label: 'Credit', type: 'money', total: true },
      ],
      rows,
    });
  }

  /** Reports > Contractor month-wise (Ledgers.bas:782 GenerateContractorMonthlySummary). */
  async contractorMonthly(u: AuthUser, q: ReportQuery): Promise<Report> {
    const { from, to, text } = this.range(q);
    const c = this.contractorFilter(q);
    const months = monthsBetween(from, to);
    if (months.length > 24) throw new BadRequestException('Select at most 24 months');
    const data: { contractor: string; itemCode: string; item: string; unit: string; month: string; issued: number; returned: number }[] = await this.ds.query(
      `SELECT COALESCE(contractor_name, 'NOT MENTIONED') AS contractor, item_code AS "itemCode", MAX(item_description) OVER (PARTITION BY contractor_name, item_code) AS item,
              MAX(unit) OVER (PARTITION BY contractor_name, item_code) AS unit, to_char(date, 'YYYY-MM') AS month, issued::float, returned::float
         FROM (${CONTRACTOR_SQL}) x WHERE site_id = $1 AND date BETWEEN $2 AND $3 AND ($4::text IS NULL OR contractor_name = $4) ORDER BY 1, 3, 2`,
      [u.siteId, from, to, c.name],
    );
    const cols = months.flatMap((m) => [`${m} I`, `${m} R`]);
    const split = data.flatMap((d) => [{ ...d, col: `${d.month} I`, v: d.issued }, { ...d, col: `${d.month} R`, v: d.returned }]).filter((d) => d.v);
    const rows = crosstab(split, (d) => ({ contractor: d.contractor, itemCode: d.itemCode, item: d.item, unit: d.unit }), (d) => d.col, (d) => d.v, cols);
    const sum = (r: ReportRow, odd: number) => Math.round(months.reduce((s, _, i) => s + Number(r[`c${i * 2 + odd}`] ?? 0), 0) * 1000) / 1000;
    for (const r of rows) {
      r.issued = sum(r, 0);
      r.returned = sum(r, 1);
      r.balance = Math.round((Number(r.issued) - Number(r.returned)) * 1000) / 1000;
    }
    const name = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' });
    return makeReport({
      title: 'CONTRACTOR LEDGER - MONTH WISE', subtitle: `${c.text} - ${u.siteName} - ${text}`,
      columns: [
        { key: 'contractor', label: 'Contractor' }, { key: 'itemCode', label: 'Item code' }, { key: 'item', label: 'Item' }, { key: 'unit', label: 'Unit' },
        ...months.flatMap((m, i): ReportColumn[] => [{ key: `c${i * 2}`, label: `${name(m)} issued`, type: 'qty' }, { key: `c${i * 2 + 1}`, label: `${name(m)} returned`, type: 'qty' }]),
        { key: 'issued', label: 'Total issued', type: 'qty' }, { key: 'returned', label: 'Total returned', type: 'qty' }, { key: 'balance', label: 'Balance', type: 'qty' },
      ],
      rows,
    });
  }

  /** Reports > Diesel (FrmDieselReport.frm): every item named DIESEL. Slips without a vehicle no go under their tower (the store wrote JCB, DG SET ... there). */
  async diesel(u: AuthUser, q: ReportQuery): Promise<Report> {
    const { month, first, last } = this.month(q);
    const moves = await this.ds.query(
      `SELECT to_char(mv.date, 'YYYY-MM-DD') AS date, mv.qty_in::float AS "qtyIn", mv.qty_out::float AS "qtyOut", mv.party, COALESCE(i.vehicle_machine_no, i.tower_name) AS vehicle, mv.kind
         FROM (${MOVEMENTS_SQL}) mv LEFT JOIN issue i ON mv.kind = 'ISSUE' AND i.site_id = mv.site_id AND i.slip_no::text = mv.doc_no
        WHERE mv.site_id = $1 AND mv.item_description = 'DIESEL' AND mv.date <= $2`,
      [u.siteId, last],
    );
    const opening = Math.round(moves.filter((m: { date: string }) => m.date < first).reduce((s: number, m: { qtyIn: number; qtyOut: number }) => s + m.qtyIn - m.qtyOut, 0) * 1000) / 1000;
    const { vehicles, rows } = dieselRows(month, opening, moves.filter((m: { date: string }) => m.date >= first)
      .map((m: { kind: string; vehicle: string | null }) => ({ ...m, vehicle: m.kind === 'MATERIAL_OUT' ? 'SENT OUT (MON)' : m.vehicle })));
    return makeReport({
      title: 'DIESEL REPORT', subtitle: `${u.siteName} - ${dmy(first)} to ${dmy(last)}`,
      columns: [
        { key: 'date', label: 'Date', type: 'date' }, { key: 'party', label: 'Party' }, { key: 'opening', label: 'Opening', type: 'qty' },
        { key: 'received', label: 'Received', type: 'qty', total: true }, { key: 'cumReceived', label: 'Cum. received (incl. opening)', type: 'qty' },
        ...vehicles.map((v, i): ReportColumn => ({ key: `v${i}`, label: v, type: 'qty', total: true })),
        { key: 'issued', label: 'Total issue', type: 'qty', total: true }, { key: 'cumIssued', label: 'Cum. issue', type: 'qty' }, { key: 'balance', label: 'Balance', type: 'qty' },
      ],
      rows,
      notes: opening < 0 ? ['Slips without a vehicle number are shown under their tower / place.', 'The opening stock is negative: more diesel is issued than received in the saved entries. Check the MRNs of earlier months.'] : ['Slips without a vehicle number are shown under their tower / place.'],
    });
  }

  /** Rentals > Partywise rent (RentalPartywise.frm); the maths is in common/calc/rental-calc.ts. */
  async rent(u: AuthUser, q: ReportQuery): Promise<Report> {
    const { from, to, text } = this.range(q);
    const vendor = q.vendor ? norm(q.vendor) : null;
    const moves: (RentalMovement & { vendor: string; item: string; uom: string })[] = await this.ds.query(
      `SELECT vendor_name AS vendor, item_name AS item, uom, to_char(received_date, 'YYYY-MM-DD') AS date, trans_type AS "transType",
              qty_accepted::float AS qty, rent_per_month_per_piece::float AS "rentPerMonthPerPiece"
         FROM rental_transaction WHERE site_id = $1 AND received_date <= $2 AND ($3::text IS NULL OR vendor_name = $3) ORDER BY 1, 2, received_date, id`,
      [u.siteId, to, vendor],
    );
    const groups = new Map<string, typeof moves>();
    for (const m of moves) groups.set(`${m.vendor}|${m.item}`, [...(groups.get(`${m.vendor}|${m.item}`) ?? []), m]);
    const noRate: string[] = [];
    const rows = [...groups.values()].flatMap((g) => {
      const { stretches } = rentStatement(g, from, to);
      if (stretches.some((s) => !s.rentPerMonthPerPiece)) noRate.push(g[0].item);
      return stretches.map((s) => ({
        vendor: g[0].vendor, item: g[0].item, uom: g[0].uom, from: s.from, to: s.to, days: s.days, qty: s.qty,
        rentPerMonth: s.rentPerMonthPerPiece, rentPerDay: Math.round((s.rentPerMonthPerPiece / 30) * 1e4) / 1e4, rent: s.rent,
      }));
    });
    return makeReport({
      title: 'PARTYWISE RENT', subtitle: `${vendor ?? 'All vendors'} - ${u.siteName} - ${text}`,
      columns: [
        { key: 'vendor', label: 'Vendor' }, { key: 'item', label: 'Item' }, { key: 'uom', label: 'Unit' }, { key: 'from', label: 'From', type: 'date' }, { key: 'to', label: 'To', type: 'date' },
        { key: 'days', label: 'Days', type: 'int' }, { key: 'qty', label: 'Qty on hire', type: 'qty' }, { key: 'rentPerMonth', label: 'Rent / month / piece', type: 'rate' },
        { key: 'rentPerDay', label: 'Rent / day / piece', type: 'rate' }, { key: 'rent', label: 'Rent', type: 'money', total: true },
      ],
      rows,
      notes: noRate.length ? [`No rent is entered for: ${[...new Set(noRate)].join(', ')}. Enter the rent per month on the rental entries to get an amount.`] : [],
    });
  }

  /** Rentals > Total rental (TotalREntalDetails.frm): qty on hire per item with a column per vendor. */
  async onHire(u: AuthUser, q: ReportQuery): Promise<Report> {
    const asOn = q.asOn ?? todayIst();
    const data: { vendor: string; item: string; uom: string; qty: number }[] = await this.ds.query(
      `SELECT vendor_name AS vendor, item_name AS item, uom, SUM(CASE WHEN trans_type = 'RETURNED' THEN -qty_accepted ELSE qty_accepted END)::float AS qty
         FROM rental_transaction WHERE site_id = $1 AND received_date <= $2 GROUP BY 1, 2, 3 ORDER BY 2, 1`,
      [u.siteId, asOn],
    );
    const vendors = [...new Set(data.map((d) => d.vendor))].sort();
    return makeReport({
      title: 'MATERIAL ON HIRE', subtitle: `${u.siteName} - as on ${dmy(asOn)}`,
      columns: [{ key: 'item', label: 'Item' }, { key: 'uom', label: 'Unit' }, ...vendors.map((v, i): ReportColumn => ({ key: `c${i}`, label: v, type: 'qty' })), { key: 'total', label: 'Total', type: 'qty' }],
      rows: crosstab(data, (d) => ({ item: d.item, uom: d.uom }), (d) => d.vendor, (d) => d.qty, vendors),
    });
  }

  /** Purchase > Item rate ledger, all sites (Ledgers.bas:349 Item_Rate_Ledger). */
  async rateLedger(q: ReportQuery): Promise<Report> {
    const { from, to, text } = this.range(q);
    const item = await this.item(q.item);
    const rows = await this.ds.query(
      `SELECT to_char(r.date, 'YYYY-MM-DD') AS date, s.name AS site, r.supplier_name AS supplier, r.rv_no AS "rvNo", r.invoice_no AS invoice, l.make, l.size, l.unit,
              l.accepted_qty::float AS qty, l.rate::float AS rate, l.discount_pct::float AS discount,
              ROUND(l.rate * (1 - l.discount_pct / 100), 4)::float AS "netRate", l.amount::float AS amount
         FROM receipt r JOIN receipt_line l ON l.receipt_id = r.id JOIN site s ON s.id = r.site_id
        WHERE l.item_code = $1 AND r.date BETWEEN $2 AND $3 ORDER BY r.date DESC, r.rv_no DESC`,
      [item.code, from, to],
    );
    return makeReport({
      title: 'ITEM RATE LEDGER', subtitle: `${item.code} ${item.description} - All sites - ${text}`,
      columns: [
        { key: 'date', label: 'Date', type: 'date' }, { key: 'site', label: 'Site' }, { key: 'supplier', label: 'Supplier' }, { key: 'rvNo', label: 'RV no', type: 'int' }, { key: 'invoice', label: 'Invoice' },
        { key: 'make', label: 'Make' }, { key: 'size', label: 'Size' }, { key: 'unit', label: 'Unit' }, { key: 'qty', label: 'Qty', type: 'qty', total: true }, { key: 'rate', label: 'Rate', type: 'rate' },
        { key: 'discount', label: 'Disc %', type: 'qty' }, { key: 'netRate', label: 'Net rate', type: 'rate' }, { key: 'amount', label: 'Amount', type: 'money', total: true },
      ],
      rows,
    });
  }

  /** Reports > Stock report, for the Excel export of that screen. */
  async stockReport(u: AuthUser, q: ReportQuery): Promise<Report> {
    const all = q.scope === 'all' && u.role !== Role.USER;
    const asOn = q.asOn ?? todayIst();
    const rows = await this.stock.stockAsOn(all ? null : u.siteId, asOn, q.q);
    return makeReport({
      title: 'STOCK REPORT', subtitle: `${all ? 'All sites' : u.siteName} - as on ${dmy(asOn)}`,
      columns: [
        { key: 'itemCode', label: 'Item code' }, { key: 'itemDescription', label: 'Description' }, { key: 'unit', label: 'Unit' }, { key: 'materialHead', label: 'Material head' },
        { key: 'received', label: 'Received', type: 'qty' }, { key: 'materialOut', label: 'MON', type: 'qty' }, { key: 'issued', label: 'Issued', type: 'qty' },
        { key: 'returned', label: 'Returned', type: 'qty' }, { key: 'balance', label: 'Balance', type: 'qty' },
      ],
      rows: rows as unknown as ReportRow[],
    });
  }

  async itemLedger(u: AuthUser, q: ReportQuery): Promise<Report> {
    const { from, to, text } = this.range(q);
    const item = await this.item(q.item);
    const l = await this.stock.itemLedger(u.siteId, item.code, from, to);
    return makeReport({
      title: 'ITEM LEDGER', subtitle: `${item.code} ${item.description} (${item.unit}) - ${u.siteName} - ${text}`,
      columns: [
        { key: 'date', label: 'Date', type: 'date' }, { key: 'kind', label: 'Type' }, { key: 'docNo', label: 'Doc no' }, { key: 'party', label: 'Party / issued to' },
        { key: 'qtyIn', label: 'In', type: 'qty', total: true }, { key: 'qtyOut', label: 'Out', type: 'qty', total: true }, { key: 'balance', label: 'Balance', type: 'qty' },
      ],
      rows: [{ kind: 'OPENING', balance: l.opening }, ...l.lines.map((x) => ({ ...x, kind: KIND[x.kind] ?? x.kind }))] as ReportRow[],
    });
  }
}
