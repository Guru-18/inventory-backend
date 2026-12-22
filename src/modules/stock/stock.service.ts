import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { round3 } from '../../common/calc/round';

/**
 * Stock is never stored; it is derived from the movement tables (same as the Excel reports):
 *   balance = receipts (MRN accepted, in stock unit)
 *           - material out (MON)
 *           - issues (qty issued)
 *           + issue returns (qty accepted)
 * Sources: MonthlyStockReport.frm CreateStockSheet, Module1.bas GetCumReceipt/GetCumIssue,
 *          Ledgers.bas GenerateItemLedger_Final, DashBoard.bas RefreshDashboard.
 */
export const MOVEMENTS_SQL = `
  SELECT r.site_id, r.date, 'RECEIPT'::text AS kind, r.rv_no::text AS doc_no, r.supplier_name AS party,
         l.item_code, l.item_description, l.unit, l.stock_qty AS qty_in, 0::numeric AS qty_out, l.rate, l.amount
    FROM receipt r JOIN receipt_line l ON l.receipt_id = r.id
  UNION ALL
  SELECT m.site_id, m.date, 'MATERIAL_OUT', m.mon_no::text, m.party_name,
         l.item_code, l.item_description, l.unit, 0, l.stock_qty, l.rate, l.amount
    FROM material_out m JOIN material_out_line l ON l.material_out_id = m.id
  UNION ALL
  SELECT i.site_id, i.date, 'ISSUE', i.slip_no::text, COALESCE(i.contractor_name, i.location),
         l.item_code, l.item_description, l.unit, 0, l.qty_issued, l.rate, l.amount
    FROM issue i JOIN issue_line l ON l.issue_id = i.id
  UNION ALL
  SELECT x.site_id, x.date, 'ISSUE_RETURN', x.slip_no::text, COALESCE(x.contractor_name, x.location),
         l.item_code, l.item_description, l.unit, l.qty_accepted, 0, l.rate, l.amount
    FROM issue_return x JOIN issue_return_line l ON l.issue_return_id = x.id
`;

export interface StockRow {
  itemCode: string;
  itemDescription: string;
  unit: string;
  materialHead: string | null;
  received: number;
  materialOut: number;
  issued: number;
  returned: number;
  balance: number;
}

export interface LedgerRow {
  date: string;
  kind: string;
  docNo: string;
  party: string | null;
  qtyIn: number;
  qtyOut: number;
  balance: number;
}

@Injectable()
export class StockService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Balance for one item at one site (used by issue / indent forms: CumReceipt, CumIssue,
   * Balance).
   */
  async itemBalance(
    siteId: number,
    itemCode: string,
    manager: EntityManager = this.dataSource.manager,
  ) {
    const [row] = await manager.query(
      `SELECT COALESCE(SUM(qty_in),0)::float AS qty_in, COALESCE(SUM(qty_out),0)::float AS qty_out
         FROM (${MOVEMENTS_SQL}) mv WHERE site_id = $1 AND item_code = $2`,
      [siteId, itemCode],
    );
    return {
      itemCode,
      cumIn: row.qty_in as number,
      cumOut: row.qty_out as number,
      balance: row.qty_in - row.qty_out,
    };
  }

  /**
   * Stock that is available for a document which takes material out (issue slip, MON).
   * When editing, the quantities already on the saved document are added back, because
   * saving replaces them.
   */
  async availableStock(
    manager: EntityManager,
    siteId: number,
    itemCodes: string[],
    savedLines: { itemCode: string; qty: number }[],
  ): Promise<Map<string, number>> {
    const available = new Map<string, number>();
    for (const itemCode of new Set(itemCodes)) {
      const { balance } = await this.itemBalance(siteId, itemCode, manager);
      const qtyOnSavedDocument = savedLines
        .filter((line) => line.itemCode === itemCode)
        .reduce((sum, line) => sum + line.qty, 0);
      available.set(itemCode, balance + qtyOnSavedDocument);
    }
    return available;
  }

  /**
   * Stock statement for a site as on a date (Reports > Stock Report). siteId null = all sites
   * (admin).
   */
  async stockAsOn(siteId: number | null, asOn: string, searchText?: string): Promise<StockRow[]> {
    const params: unknown[] = [asOn];
    let siteFilter = '';
    if (siteId !== null) {
      params.push(siteId);
      siteFilter = `AND site_id = $${params.length}`;
    }
    let search = '';
    if (searchText) {
      params.push(`%${searchText}%`);
      search = `AND (mv.item_code ILIKE $${params.length} OR mv.item_description ILIKE $${params.length})`;
    }
    const rows = await this.dataSource.query(
      `SELECT mv.item_code,
              MAX(COALESCE(it.description, mv.item_description)) AS item_description,
              MAX(COALESCE(it.unit, mv.unit)) AS unit,
              MAX(it.material_head) AS material_head,
              SUM(CASE WHEN kind='RECEIPT' THEN qty_in ELSE 0 END)::float AS received,
              SUM(CASE WHEN kind='MATERIAL_OUT' THEN qty_out ELSE 0 END)::float AS material_out,
              SUM(CASE WHEN kind='ISSUE' THEN qty_out ELSE 0 END)::float AS issued,
              SUM(CASE WHEN kind='ISSUE_RETURN' THEN qty_in ELSE 0 END)::float AS returned
         FROM (${MOVEMENTS_SQL}) mv
         LEFT JOIN item it ON it.code = mv.item_code
        WHERE mv.date <= $1 ${siteFilter} ${search}
        GROUP BY mv.item_code
        ORDER BY 2`,
      params,
    );
    return rows.map((row: Record<string, unknown>) => {
      const received = Number(row.received);
      const materialOut = Number(row.material_out);
      const issued = Number(row.issued);
      const returned = Number(row.returned);
      return {
        itemCode: row.item_code as string,
        itemDescription: row.item_description as string,
        unit: row.unit as string,
        materialHead: (row.material_head as string) ?? null,
        received,
        materialOut,
        issued,
        returned,
        balance: round3(received - materialOut - issued + returned),
      };
    });
  }

  /** Item ledger with opening balance and running balance (Reports > Item Ledger). */
  async itemLedger(siteId: number, itemCode: string, from: string, to: string) {
    const [before] = await this.dataSource.query(
      `SELECT COALESCE(SUM(qty_in - qty_out),0)::float AS opening
         FROM (${MOVEMENTS_SQL}) mv WHERE site_id=$1 AND item_code=$2 AND date < $3`,
      [siteId, itemCode, from],
    );
    const rows = await this.dataSource.query(
      `SELECT to_char(date,'YYYY-MM-DD') AS date, kind, doc_no, party, qty_in::float, qty_out::float
         FROM (${MOVEMENTS_SQL}) mv
        WHERE site_id=$1 AND item_code=$2 AND date BETWEEN $3 AND $4
        ORDER BY date, CASE kind WHEN 'RECEIPT' THEN 0 WHEN 'ISSUE_RETURN' THEN 1 ELSE 2 END, doc_no`,
      [siteId, itemCode, from, to],
    );
    let balance = Number(before.opening);
    const lines: LedgerRow[] = rows.map((row: Record<string, unknown>) => {
      balance = round3(balance + Number(row.qty_in) - Number(row.qty_out));
      return {
        date: row.date as string,
        kind: row.kind as string,
        docNo: row.doc_no as string,
        party: (row.party as string) ?? null,
        qtyIn: Number(row.qty_in),
        qtyOut: Number(row.qty_out),
        balance,
      };
    });
    return { itemCode, from, to, opening: Number(before.opening), closing: balance, lines };
  }

  /** Item stock across all sites (Purchase > Item Stock; Ledgers.bas ItemStock_AllSites). */
  async itemAcrossSites(itemCode: string) {
    const rows = await this.dataSource.query(
      `SELECT s.name AS site, COALESCE(SUM(qty_in - qty_out),0)::float AS balance
         FROM (${MOVEMENTS_SQL}) mv JOIN site s ON s.id = mv.site_id
        WHERE item_code = $1 GROUP BY s.name ORDER BY s.name`,
      [itemCode],
    );
    return rows as { site: string; balance: number }[];
  }

  /** Dashboard totals (DashBoard.bas RefreshDashboard). */
  async dashboard(siteId: number | null) {
    const params: unknown[] = [];
    let where = '';
    if (siteId !== null) {
      params.push(siteId);
      where = 'WHERE site_id = $1';
    }
    const [totals] = await this.dataSource.query(
      `SELECT COALESCE(SUM(qty_in),0)::float AS total_in, COALESCE(SUM(qty_out),0)::float AS total_out,
              COALESCE(SUM(CASE WHEN kind='RECEIPT' THEN amount ELSE 0 END),0)::float AS receipt_value,
              COUNT(DISTINCT item_code)::int AS items
         FROM (${MOVEMENTS_SQL}) mv ${where}`,
      params,
    );
    return {
      totalReceivedQty: totals.total_in,
      totalOutQty: totals.total_out,
      totalStockQty: round3(totals.total_in - totals.total_out),
      receiptValue: totals.receipt_value,
      distinctItems: totals.items,
    };
  }
}
