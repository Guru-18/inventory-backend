import { BadRequestException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { round3 } from '../utils/calc/round';
import { getContractor, getDateRange } from './report-inputs';
import { crosstab, monthsBetween } from './report-rules';
import { makeReport, Report, ReportColumn } from './report.types';
import { GetReportDto } from './dto/get-report.dto';

/** Issue and return lines of contractors as one list; returns count with the accepted qty. */
const CONTRACTOR_SQL = `
  SELECT i.site_id, i.date, 'ISSUE' AS kind, i.slip_no, i.issue_type AS type, i.contractor_name,
         l.item_code, l.item_description, l.unit,
         l.qty_issued AS issued,
         0::numeric AS returned,
         l.total_debit_amount AS debit,
         0::numeric AS credit
    FROM issue i
    JOIN issue_line l ON l.issue_id = i.id
  UNION ALL
  SELECT r.site_id, r.date, 'RETURN', r.slip_no, r.return_type, r.contractor_name,
         l.item_code, l.item_description, l.unit,
         0,
         l.qty_accepted,
         0,
         l.total_amount
    FROM issue_return r
    JOIN issue_return_line l ON l.issue_return_id = r.id`;

interface ContractorMonthRecord {
  contractor: string;
  itemCode: string;
  item: string;
  unit: string;
  month: string;
  issued: number;
  returned: number;
}

/** 2026-04 -> Apr 26 */
const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  });

/** What each contractor took from and returned to the store. */
@Injectable()
export class ContractorReportsService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Reports > Contractor ledger (FrmContractorLedger.frm): issued, returned and balance per item.
   */
  async contractorLedger(user: AuthUser, query: GetReportDto): Promise<Report> {
    const { from, to, text } = getDateRange(query);
    const contractor = getContractor(query);
    const rows = await this.dataSource.query(
      `SELECT COALESCE(contractor_name, 'NOT MENTIONED') AS contractor,
              item_code AS "itemCode",
              MAX(item_description) AS item,
              MAX(unit) AS unit,
              SUM(issued)::float AS issued,
              SUM(returned)::float AS returned,
              SUM(issued - returned)::float AS balance,
              SUM(debit)::float AS debit,
              SUM(credit)::float AS credit,
              SUM(debit - credit)::float AS net
         FROM (${CONTRACTOR_SQL}) x
        WHERE site_id = $1
          AND date BETWEEN $2 AND $3
          AND ($4::text IS NULL OR contractor_name = $4)
        GROUP BY 1, 2
        ORDER BY 1, 3`,
      [user.siteId, from, to, contractor.name],
    );
    return makeReport({
      title: 'CONTRACTOR LEDGER',
      subtitle: `${contractor.text} - ${user.siteName} - ${text}`,
      columns: [
        { key: 'contractor', label: 'Contractor' },
        { key: 'itemCode', label: 'Item code' },
        { key: 'item', label: 'Item' },
        { key: 'unit', label: 'Unit' },
        { key: 'issued', label: 'Issued', type: 'qty' },
        { key: 'returned', label: 'Returned', type: 'qty' },
        { key: 'balance', label: 'Balance', type: 'qty' },
        { key: 'debit', label: 'Debit', type: 'money', total: true },
        { key: 'credit', label: 'Credit', type: 'money', total: true },
        { key: 'net', label: 'Net debit', type: 'money', total: true },
      ],
      rows,
    });
  }

  /** The slips behind the contractor ledger. */
  async contractorDetail(user: AuthUser, query: GetReportDto): Promise<Report> {
    const { from, to, text } = getDateRange(query);
    if (!query.contractor) throw new BadRequestException('Select a contractor');
    const contractor = getContractor(query);
    const rows = await this.dataSource.query(
      `SELECT to_char(date, 'YYYY-MM-DD') AS date,
              kind,
              slip_no AS "slipNo",
              type,
              item_code AS "itemCode",
              item_description AS item,
              unit,
              NULLIF(issued, 0)::float AS issued,
              NULLIF(returned, 0)::float AS returned,
              debit::float,
              credit::float
         FROM (${CONTRACTOR_SQL}) x
        WHERE site_id = $1 AND x.date BETWEEN $2 AND $3 AND contractor_name = $4
        ORDER BY x.date, kind, slip_no`,
      [user.siteId, from, to, contractor.name],
    );
    return makeReport({
      title: 'CONTRACTOR LEDGER - DETAILED',
      subtitle: `${contractor.text} - ${user.siteName} - ${text}`,
      columns: [
        { key: 'date', label: 'Date', type: 'date' },
        { key: 'kind', label: 'Slip' },
        { key: 'slipNo', label: 'Slip no', type: 'int' },
        { key: 'type', label: 'Type' },
        { key: 'itemCode', label: 'Item code' },
        { key: 'item', label: 'Item' },
        { key: 'unit', label: 'Unit' },
        { key: 'issued', label: 'Issued', type: 'qty' },
        { key: 'returned', label: 'Returned', type: 'qty' },
        { key: 'debit', label: 'Debit', type: 'money', total: true },
        { key: 'credit', label: 'Credit', type: 'money', total: true },
      ],
      rows,
    });
  }

  /** Reports > Contractor month-wise (Ledgers.bas:782 GenerateContractorMonthlySummary). */
  async contractorMonthly(user: AuthUser, query: GetReportDto): Promise<Report> {
    const { from, to, text } = getDateRange(query);
    const contractor = getContractor(query);
    const months = monthsBetween(from, to);
    if (months.length > 24) throw new BadRequestException('Select at most 24 months');
    const records: ContractorMonthRecord[] = await this.dataSource.query(
      `SELECT COALESCE(contractor_name, 'NOT MENTIONED') AS contractor,
              item_code AS "itemCode",
              MAX(item_description) OVER (PARTITION BY contractor_name, item_code) AS item,
              MAX(unit) OVER (PARTITION BY contractor_name, item_code) AS unit,
              to_char(date, 'YYYY-MM') AS month,
              issued::float,
              returned::float
         FROM (${CONTRACTOR_SQL}) x
        WHERE site_id = $1
          AND date BETWEEN $2 AND $3
          AND ($4::text IS NULL OR contractor_name = $4)
        ORDER BY 1, 3, 2`,
      [user.siteId, from, to, contractor.name],
    );

    // Every month has two columns: issued (I) and returned (R).
    // crosstab() names them c0, c1, c2 ... in this order.
    const columnNames = months.flatMap((month) => [`${month} I`, `${month} R`]);
    const values = records
      .flatMap((record) => [
        { record, columnName: `${record.month} I`, qty: record.issued },
        { record, columnName: `${record.month} R`, qty: record.returned },
      ])
      .filter((value) => value.qty);
    const rows = crosstab(
      values,
      ({ record }) => ({
        contractor: record.contractor,
        itemCode: record.itemCode,
        item: record.item,
        unit: record.unit,
      }),
      (value) => value.columnName,
      (value) => value.qty,
      columnNames,
    );

    for (const row of rows) {
      let issued = 0;
      let returned = 0;
      months.forEach((_, index) => {
        issued += Number(row[`c${index * 2}`] ?? 0);
        returned += Number(row[`c${index * 2 + 1}`] ?? 0);
      });
      row.issued = round3(issued);
      row.returned = round3(returned);
      row.balance = round3(row.issued - row.returned);
    }

    return makeReport({
      title: 'CONTRACTOR LEDGER - MONTH WISE',
      subtitle: `${contractor.text} - ${user.siteName} - ${text}`,
      columns: [
        { key: 'contractor', label: 'Contractor' },
        { key: 'itemCode', label: 'Item code' },
        { key: 'item', label: 'Item' },
        { key: 'unit', label: 'Unit' },
        ...months.flatMap((month, index): ReportColumn[] => [
          { key: `c${index * 2}`, label: `${monthName(month)} issued`, type: 'qty' },
          { key: `c${index * 2 + 1}`, label: `${monthName(month)} returned`, type: 'qty' },
        ]),
        { key: 'issued', label: 'Total issued', type: 'qty' },
        { key: 'returned', label: 'Total returned', type: 'qty' },
        { key: 'balance', label: 'Balance', type: 'qty' },
      ],
      rows,
    });
  }
}
