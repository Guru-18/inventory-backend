import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { RentalMovement, rentStatement } from '../utils/calc/rental-calc';
import { round4 } from '../utils/calc/round';
import { norm, todayIst } from '../utils/helpers/text';
import { formatDate, getDateRange } from './report-inputs';
import { crosstab } from './report-rules';
import { makeReport, Report, ReportColumn, ReportRow } from './report.types';
import { GetReportDto } from './dto/get-report.dto';

type VendorMovement = RentalMovement & { vendor: string; item: string; uom: string };

/** Rent and quantity of hired material. */
@Injectable()
export class RentalReportsService {
  constructor(private readonly dataSource: DataSource) {}

  /** Rentals > Partywise rent (RentalPartywise.frm); the maths is in utils/calc/rental-calc.ts. */
  async rent(user: AuthUser, query: GetReportDto): Promise<Report> {
    const { from, to, text } = getDateRange(query);
    const vendor = query.vendor ? norm(query.vendor) : null;
    const movements: VendorMovement[] = await this.dataSource.query(
      `SELECT vendor_name AS vendor,
              item_name AS item,
              uom,
              to_char(received_date, 'YYYY-MM-DD') AS date,
              trans_type AS "transType",
              qty_accepted::float AS qty,
              rent_per_month_per_piece::float AS "rentPerMonthPerPiece"
         FROM rental_transaction
        WHERE site_id = $1
          AND received_date <= $2
          AND ($3::text IS NULL OR vendor_name = $3)
        ORDER BY 1, 2, received_date, id`,
      [user.siteId, to, vendor],
    );

    // Rent is calculated for each vendor + item on its own.
    const groups = new Map<string, VendorMovement[]>();
    for (const movement of movements) {
      const key = `${movement.vendor}|${movement.item}`;
      const group = groups.get(key) ?? [];
      group.push(movement);
      groups.set(key, group);
    }

    const rows: ReportRow[] = [];
    const itemsWithoutRent = new Set<string>();
    for (const group of groups.values()) {
      const { vendor, item, uom } = group[0];
      for (const stretch of rentStatement(group, from, to).stretches) {
        if (!stretch.rentPerMonthPerPiece) itemsWithoutRent.add(item);
        rows.push({
          vendor,
          item,
          uom,
          from: stretch.from,
          to: stretch.to,
          days: stretch.days,
          qty: stretch.qty,
          rentPerMonth: stretch.rentPerMonthPerPiece,
          rentPerDay: round4(stretch.rentPerMonthPerPiece / 30),
          rent: stretch.rent,
        });
      }
    }

    const notes: string[] = [];
    if (itemsWithoutRent.size) {
      const itemNames = [...itemsWithoutRent].join(', ');
      notes.push(
        `No rent is entered for: ${itemNames}. Enter the rent per month on the rental entries to get an amount.`,
      );
    }

    return makeReport({
      title: 'PARTYWISE RENT',
      subtitle: `${vendor ?? 'All vendors'} - ${user.siteName} - ${text}`,
      columns: [
        { key: 'vendor', label: 'Vendor' },
        { key: 'item', label: 'Item' },
        { key: 'uom', label: 'Unit' },
        { key: 'from', label: 'From', type: 'date' },
        { key: 'to', label: 'To', type: 'date' },
        { key: 'days', label: 'Days', type: 'int' },
        { key: 'qty', label: 'Qty on hire', type: 'qty' },
        { key: 'rentPerMonth', label: 'Rent / month / piece', type: 'rate' },
        { key: 'rentPerDay', label: 'Rent / day / piece', type: 'rate' },
        { key: 'rent', label: 'Rent', type: 'money', total: true },
      ],
      rows,
      notes,
    });
  }

  /**
   * Rentals > Total rental (TotalREntalDetails.frm): qty on hire per item with a column per
   * vendor.
   */
  async onHire(user: AuthUser, query: GetReportDto): Promise<Report> {
    const asOn = query.asOn ?? todayIst();
    const records: { vendor: string; item: string; uom: string; qty: number }[] =
      await this.dataSource.query(
        `SELECT vendor_name AS vendor,
                item_name AS item,
                uom,
                SUM(CASE WHEN trans_type = 'RETURNED' THEN -qty_accepted ELSE qty_accepted END)::float AS qty
           FROM rental_transaction
          WHERE site_id = $1 AND received_date <= $2
          GROUP BY 1, 2, 3
          ORDER BY 2, 1`,
        [user.siteId, asOn],
      );
    const vendors = [...new Set(records.map((record) => record.vendor))].sort();
    return makeReport({
      title: 'MATERIAL ON HIRE',
      subtitle: `${user.siteName} - as on ${formatDate(asOn)}`,
      columns: [
        { key: 'item', label: 'Item' },
        { key: 'uom', label: 'Unit' },
        ...vendors.map((vendor, index): ReportColumn => ({
          key: `c${index}`,
          label: vendor,
          type: 'qty',
        })),
        { key: 'total', label: 'Total', type: 'qty' },
      ],
      rows: crosstab(
        records,
        (record) => ({ item: record.item, uom: record.uom }),
        (record) => record.vendor,
        (record) => record.qty,
        vendors,
      ),
    });
  }
}
