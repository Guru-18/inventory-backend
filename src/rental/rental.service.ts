import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService, auditSnapshot } from '../audit/audit.service';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { cleanVehicleNo } from '../utils/calc/receipt-calc';
import { fetchPage, filterByDate } from '../utils/helpers/pagination';
import { PaginationResponse } from '../utils/common/interfaces/pagination.interface';
import { norm, normOrNull } from '../utils/helpers/text';
import { Site } from '../site/entity/site.entity';
import { RentalTransaction } from './entity/rental-transaction.entity';
import { RentalDto } from './dto/rental.dto';
import { GetRentalDto } from './dto/get-rental.dto';

/** Hired shuttering / scaffolding movements - port of RentalDataEntry.frm. */
@Injectable()
export class RentalService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  async list(siteId: number, query: GetRentalDto): Promise<PaginationResponse<RentalTransaction>> {
    const listQuery = this.dataSource
      .getRepository(RentalTransaction)
      .createQueryBuilder('r')
      .where('r.siteId = :siteId', { siteId });

    filterByDate(listQuery, 'r.receivedDate', query);
    if (query.vendor) {
      listQuery.andWhere('r.vendorName = :vendor', { vendor: norm(query.vendor) });
    }
    if (query.q) {
      listQuery.andWhere('(r.vendorName ILIKE :q OR r.itemName ILIKE :q OR r.invoiceNo ILIKE :q)', {
        q: `%${query.q}%`,
      });
    }

    listQuery.orderBy('r.receivedDate', 'DESC').addOrderBy('r.id', 'DESC');
    return fetchPage(listQuery, query);
  }

  /** Vendors, items and units already used at this site, for the entry form suggestions. */
  async options(siteId: number) {
    const usedValues = async (column: 'vendor_name' | 'item_name' | 'uom') => {
      const rows: { value: string }[] = await this.dataSource.query(
        `SELECT DISTINCT ${column} AS value FROM rental_transaction WHERE site_id = $1 ORDER BY 1`,
        [siteId],
      );
      return rows.map((row) => row.value);
    };
    const [vendors, items, units] = await Promise.all([
      usedValues('vendor_name'),
      usedValues('item_name'),
      usedValues('uom'),
    ]);
    return { vendors, items, units };
  }

  async get(siteId: number, id: number, manager: EntityManager = this.dataSource.manager) {
    const rental = await manager.getRepository(RentalTransaction).findOneBy({ siteId, id });
    if (!rental) throw new NotFoundException('Rental entry not found');
    return rental;
  }

  /** Adds an entry, or changes the entry with this id. */
  async save(user: AuthUser, dto: RentalDto, id?: number) {
    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(RentalTransaction);
      const existing = id ? await this.get(user.siteId, id, manager) : null;
      const site = await manager.getRepository(Site).findOneByOrFail({ id: user.siteId });
      const qtyAccepted = dto.qtyAccepted ?? dto.qty;
      if (qtyAccepted > dto.qty) throw new BadRequestException('Accepted qty is more than the qty');
      const row = repo.create({
        ...(existing ?? { siteId: user.siteId, createdBy: user.username }),
        transType: dto.transType,
        vendorName: norm(dto.vendorName),
        invoiceNo: norm(dto.invoiceNo),
        invoiceDate: dto.invoiceDate,
        receivedDate: dto.receivedDate,
        itemName: norm(dto.itemName),
        uom: norm(dto.uom),
        qty: dto.qty,
        qtyAccepted,
        rentPerMonthPerPiece: dto.rentPerMonthPerPiece ?? 0,
        location: normOrNull(dto.location) ?? (existing ? null : site.name),
        vehicleNo: dto.vehicleNo ? cleanVehicleNo(dto.vehicleNo) : null,
        remarks: dto.remarks?.trim() || null,
      });
      const before = existing ? auditSnapshot(existing) : null;
      const saved = await repo.save(row);
      await this.audit.log(
        manager,
        user,
        'rental_transaction',
        saved.id,
        existing ? 'UPDATE' : 'CREATE',
        before,
        { ...dto },
      );
      return { ...saved, warnings: await this.warnings(manager, saved) };
    });
  }

  /** Returning more than is on hire is allowed (old receipts may be missing) but pointed out. */
  private async warnings(manager: EntityManager, rental: RentalTransaction): Promise<string[]> {
    const [{ onHire }] = await manager.query(
      `SELECT COALESCE(SUM(CASE WHEN trans_type = 'RETURNED' THEN -qty_accepted ELSE qty_accepted END), 0)::float AS "onHire"
         FROM rental_transaction WHERE site_id = $1 AND vendor_name = $2 AND item_name = $3`,
      [rental.siteId, rental.vendorName, rental.itemName],
    );
    if (onHire >= 0) return [];
    return [
      `${rental.itemName}: more is returned to ${rental.vendorName} than was received (${onHire})`,
    ];
  }

  async remove(user: AuthUser, id: number) {
    return this.dataSource.transaction(async (manager) => {
      const existing = await this.get(user.siteId, id, manager);
      await manager.getRepository(RentalTransaction).delete(id);
      await this.audit.log(manager, user, 'rental_transaction', id, 'DELETE', existing, null);
      return { ok: true };
    });
  }
}
