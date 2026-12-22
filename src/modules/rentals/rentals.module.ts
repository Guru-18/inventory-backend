import {
  BadRequestException, Body, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, ParseIntPipe, Post, Put, Query,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService, auditSnapshot } from '../../common/audit.service';
import { ADMIN_ONLY, DATA_ENTRY, REPORTS } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { cleanVehicleNo } from '../../common/calc/receipt-calc';
import { Page } from '../../common/pagination';
import { norm, normOrNull } from '../../common/text';
import { Site } from '../sites/site.entity';
import { RentalDto, RentalListQuery } from './rentals.dto';
import { RentalTransaction } from './rental.entity';

/** Hired shuttering / scaffolding movements - port of RentalDataEntry.frm. */
@Injectable()
export class RentalsService {
  constructor(private readonly ds: DataSource, private readonly audit: AuditService) {}

  async list(siteId: number, q: RentalListQuery): Promise<Page<RentalTransaction>> {
    const page = q.page ?? 1, pageSize = q.pageSize ?? 50;
    const qb = this.ds.getRepository(RentalTransaction).createQueryBuilder('r').where('r.siteId = :siteId', { siteId });
    if (q.from) qb.andWhere('r.receivedDate >= :from', { from: q.from });
    if (q.to) qb.andWhere('r.receivedDate <= :to', { to: q.to });
    if (q.vendor) qb.andWhere('r.vendorName = :vendor', { vendor: norm(q.vendor) });
    if (q.q) qb.andWhere('(r.vendorName ILIKE :q OR r.itemName ILIKE :q OR r.invoiceNo ILIKE :q)', { q: `%${q.q}%` });
    const [items, total] = await qb.orderBy('r.receivedDate', 'DESC').addOrderBy('r.id', 'DESC')
      .skip((page - 1) * pageSize).take(pageSize).getManyAndCount();
    return { items, total, page, pageSize };
  }

  /** Vendors, items and units already used at this site, for the entry form suggestions. */
  async options(siteId: number) {
    const distinct = (col: string) => this.ds.query(`SELECT DISTINCT ${col} AS v FROM rental_transaction WHERE site_id = $1 ORDER BY 1`, [siteId])
      .then((rows: { v: string }[]) => rows.map((r) => r.v));
    const [vendors, items, units] = await Promise.all([distinct('vendor_name'), distinct('item_name'), distinct('uom')]);
    return { vendors, items, units };
  }

  async get(siteId: number, id: number, em: EntityManager = this.ds.manager) {
    const r = await em.getRepository(RentalTransaction).findOneBy({ siteId, id });
    if (!r) throw new NotFoundException('Rental entry not found');
    return r;
  }

  async save(user: AuthUser, dto: RentalDto, id?: number) {
    return this.ds.transaction(async (em) => {
      const repo = em.getRepository(RentalTransaction);
      const existing = id ? await this.get(user.siteId, id, em) : null;
      const site = await em.getRepository(Site).findOneByOrFail({ id: user.siteId });
      const qtyAccepted = dto.qtyAccepted ?? dto.qty;
      if (qtyAccepted > dto.qty) throw new BadRequestException('Accepted qty is more than the qty');
      const row = repo.create({
        ...(existing ?? { siteId: user.siteId, createdBy: user.username }),
        transType: dto.transType, vendorName: norm(dto.vendorName), invoiceNo: norm(dto.invoiceNo), invoiceDate: dto.invoiceDate,
        receivedDate: dto.receivedDate, itemName: norm(dto.itemName), uom: norm(dto.uom), qty: dto.qty, qtyAccepted,
        rentPerMonthPerPiece: dto.rentPerMonthPerPiece ?? 0,
        location: normOrNull(dto.location) ?? (existing ? null : site.name),
        vehicleNo: dto.vehicleNo ? cleanVehicleNo(dto.vehicleNo) : null,
        remarks: dto.remarks?.trim() || null,
      });
      const before = existing ? auditSnapshot(existing) : null;
      const saved = await repo.save(row);
      await this.audit.log(em, user, 'rental_transaction', saved.id, existing ? 'UPDATE' : 'CREATE', before, { ...dto });
      return { ...saved, warnings: await this.warnings(em, saved) };
    });
  }

  /** Returning more than is on hire is allowed (old receipts may be missing) but pointed out. */
  private async warnings(em: EntityManager, r: RentalTransaction): Promise<string[]> {
    const [{ onHire }] = await em.query(
      `SELECT COALESCE(SUM(CASE WHEN trans_type = 'RETURNED' THEN -qty_accepted ELSE qty_accepted END), 0)::float AS "onHire"
         FROM rental_transaction WHERE site_id = $1 AND vendor_name = $2 AND item_name = $3`,
      [r.siteId, r.vendorName, r.itemName],
    );
    return onHire < 0 ? [`${r.itemName}: more is returned to ${r.vendorName} than was received (${onHire})`] : [];
  }

  async remove(user: AuthUser, id: number) {
    return this.ds.transaction(async (em) => {
      const existing = await this.get(user.siteId, id, em);
      await em.getRepository(RentalTransaction).delete(id);
      await this.audit.log(em, user, 'rental_transaction', id, 'DELETE', existing, null);
      return { ok: true };
    });
  }
}

@Controller('rentals')
export class RentalsController {
  constructor(private readonly rentals: RentalsService) {}

  @Roles(...REPORTS) @Get() list(@CurrentUser() u: AuthUser, @Query() q: RentalListQuery) {
    return this.rentals.list(u.siteId, q);
  }
  @Roles(...REPORTS) @Get('options') options(@CurrentUser() u: AuthUser) {
    return this.rentals.options(u.siteId);
  }
  @Roles(...REPORTS) @Get(':id') get(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.rentals.get(u.siteId, id);
  }
  @Roles(...DATA_ENTRY) @Post() create(@CurrentUser() u: AuthUser, @Body() dto: RentalDto) {
    return this.rentals.save(u, dto);
  }
  @Roles(...DATA_ENTRY) @Put(':id') update(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: RentalDto) {
    return this.rentals.save(u, dto, id);
  }
  @Roles(...ADMIN_ONLY) @Delete(':id') remove(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.rentals.remove(u, id);
  }
}

@Module({ controllers: [RentalsController], providers: [RentalsService] })
export class RentalsModule {}
