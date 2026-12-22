import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService, auditSnapshot } from '../audit/audit.service';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { amountInWords } from '../utils/calc/amount-words';
import { calcPoLine, poNumber, poTotals } from '../utils/calc/po-calc';
import { decideGstType, GstType } from '../utils/calc/receipt-calc';
import { resolveItems } from '../utils/helpers/item-resolver';
import { NumberingService } from '../numbering/numbering.service';
import { fetchPage, filterByDate } from '../utils/helpers/pagination';
import { PaginationResponse } from '../utils/common/interfaces/pagination.interface';
import { norm, normOrNull, todayIst } from '../utils/helpers/text';
import { Indent } from '../indent/entity/indent.entity';
import { Item } from '../item/entity/item.entity';
import { Site } from '../site/entity/site.entity';
import { Supplier } from '../supplier/entity/supplier.entity';
import { PurchaseOrderDto } from './dto/purchase-order.dto';
import { PurchaseOrderItemDto } from './dto/purchase-order-item.dto';
import { GetPurchaseOrderDto } from './dto/get-purchase-order.dto';
import { PurchaseOrder } from './entity/purchase-order.entity';
import { PurchaseOrderItem } from './entity/purchase-order-item.entity';
import { PurchaseOrderRevision } from './entity/purchase-order-revision.entity';

/** PO numbers run across all sites, as in the shared purchase_orders.xlsx. */
const ALL_SITES = 0;
/** Text as typed, or null when it is empty. */
const textOrNull = (value?: string) => value?.trim() || null;

/**
 * Purchase orders - port of PurchaseForm.frm. Each save is a revision (R0, R1 ...): the current
 * one is in purchase_order,
 * and every saved revision is kept complete in purchase_order_revision.
 */
@Injectable()
export class PurchaseOrderService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly numbering: NumberingService,
    private readonly audit: AuditService,
  ) {}

  /** One page of the list. ?scope=all shows the orders of every site. */
  async list(
    siteId: number,
    query: GetPurchaseOrderDto,
  ): Promise<PaginationResponse<PurchaseOrder & { siteName: string }>> {
    const listQuery = this.dataSource
      .getRepository(PurchaseOrder)
      .createQueryBuilder('p')
      .where('TRUE');
    if (query.scope !== 'all') listQuery.andWhere('p.siteId = :siteId', { siteId });
    filterByDate(listQuery, 'p.poDate', query);
    if (query.q) {
      listQuery.andWhere('(p.poNo ILIKE :q OR p.supplierName ILIKE :q OR p.indentNo ILIKE :q)', {
        q: `%${query.q}%`,
      });
    }
    listQuery.orderBy('p.id', 'DESC');

    const page = await fetchPage(listQuery, query);

    // The table holds only the site id; add the name for the screen.
    const sites = await this.dataSource.getRepository(Site).find();
    const siteNames = new Map(sites.map((site) => [site.id, site.name]));
    const items = page.items.map((order) => ({
      ...order,
      siteName: siteNames.get(order.siteId) ?? '',
    }));
    return { ...page, items };
  }

  /** One order as it is now (the newest revision). */
  async get(id: number) {
    const po = await this.dataSource
      .getRepository(PurchaseOrder)
      .findOne({ where: { id }, relations: { items: true }, order: { items: { lineNo: 'ASC' } } });
    if (!po) throw new NotFoundException('Purchase order not found');
    return this.present(po);
  }

  /** The saved revisions, newest first. */
  async revisions(id: number) {
    const rows = await this.dataSource
      .getRepository(PurchaseOrderRevision)
      .find({ where: { purchaseOrderId: id }, order: { revNo: 'DESC' } });
    return rows.map((revision) => ({
      revNo: revision.revNo,
      createdAt: revision.createdAt,
      createdBy: revision.createdBy,
      totalAmount: (revision.snapshot as PurchaseOrder).totalAmount,
    }));
  }

  /** One old revision, complete as it was saved. */
  async revision(id: number, revNo: number) {
    const revision = await this.dataSource
      .getRepository(PurchaseOrderRevision)
      .findOneBy({ purchaseOrderId: id, revNo });
    if (!revision) throw new NotFoundException(`Revision ${revNo} not found`);
    return this.present(revision.snapshot as PurchaseOrder);
  }

  /** Adds what the view and the print need. */
  private async present(po: PurchaseOrder) {
    const site = await this.dataSource.getRepository(Site).findOneBy({ id: po.siteId });
    const totals = poTotals(po.items, po.gstType as GstType);
    return {
      ...po,
      siteName: site?.name ?? '',
      siteGstin: site?.gstin ?? null,
      siteStateCode: site?.stateCode ?? null,
      totals,
      amountInWords: amountInWords(totals.total),
    };
  }

  async create(user: AuthUser, dto: PurchaseOrderDto) {
    const id = await this.dataSource.transaction(async (manager) => {
      const po = await this.build(manager, user, dto);
      po.poNo = await this.takePoNo(manager, dto);
      po.revNo = 0;
      po.createdBy = user.username;
      const saved = await manager.getRepository(PurchaseOrder).save(po);
      await this.keepRevision(manager, user, saved);
      await this.setIndentStatus(manager, user, saved.siteId, saved.indentNo);
      await this.audit.log(manager, user, 'purchase_order', saved.id, 'CREATE', null, {
        poNo: saved.poNo,
      });
      return saved.id;
    });
    return this.get(id);
  }

  async update(user: AuthUser, id: number, dto: PurchaseOrderDto) {
    await this.dataSource.transaction(async (manager) => {
      const existing = await this.loadForUpdate(manager, user, id);
      if (dto.revNo !== undefined && dto.revNo !== existing.revNo) {
        throw new ConflictException(
          'This purchase order was changed by someone else. Reload the page and make your changes again.',
        );
      }
      if (dto.orderType !== existing.orderType) {
        throw new BadRequestException(
          'The order type is part of the PO number and cannot be changed. Cancel this order and make a new one.',
        );
      }
      const before = auditSnapshot(existing);
      const next = await this.build(manager, user, dto, existing);
      await manager.getRepository(PurchaseOrderItem).delete({ purchaseOrderId: id });
      const merged = manager
        .getRepository(PurchaseOrder)
        .merge(existing, { ...next, id, revNo: existing.revNo + 1, revDate: todayIst() });
      merged.items = next.items;
      merged.terms = next.terms; // merge() would keep old terms at the end of a shorter list
      const saved = await manager.getRepository(PurchaseOrder).save(merged);
      await this.keepRevision(manager, user, saved);

      // The order may have been moved to another indent: update the old and the new one.
      for (const indentNo of new Set([before.indentNo, saved.indentNo])) {
        await this.setIndentStatus(manager, user, saved.siteId, indentNo);
      }
      await this.audit.log(manager, user, 'purchase_order', id, 'UPDATE', before, {
        ...dto,
        revNo: saved.revNo,
      });
    });
    return this.get(id);
  }

  /** An order is never deleted, only cancelled. The reason is added to the remarks. */
  async cancel(user: AuthUser, id: number, reason: string) {
    await this.dataSource.transaction(async (manager) => {
      const po = await this.loadForUpdate(manager, user, id);
      const remarks = [po.remarks, `CANCELLED: ${reason.trim()}`].filter(Boolean).join('\n');
      await manager.getRepository(PurchaseOrder).update(id, { isCancelled: true, remarks });
      await this.setIndentStatus(manager, user, po.siteId, po.indentNo);
      await this.audit.log(
        manager,
        user,
        'purchase_order',
        id,
        'CANCEL',
        { isCancelled: false },
        { isCancelled: true, reason },
      );
    });
    return this.get(id);
  }

  /** The number the user typed, or the next free number, as PO-2026-001. */
  private async takePoNo(manager: EntityManager, dto: PurchaseOrderDto) {
    if (dto.number) await this.numbering.bumpTo(manager, ALL_SITES, 'PURCHASE_ORDER', dto.number);
    const number = dto.number ?? (await this.numbering.next(manager, ALL_SITES, 'PURCHASE_ORDER'));
    const year = dto.poDate.slice(0, 4);
    const poNo = poNumber(dto.orderType, year, number);

    // The running number is shared by all order types and years,
    // so PO-2026-012 and WO-2027-012 may not both exist.
    const runningNumber = poNo.split('-')[2];
    const [usedBy] = await manager.query(
      `SELECT po_no FROM purchase_order WHERE split_part(po_no, '-', 3) = $1 LIMIT 1`,
      [runningNumber],
    );
    if (usedBy) throw new ConflictException(`Number ${number} is already used by ${usedBy.po_no}`);
    return poNo;
  }

  /**
   * Loads an order that may be changed, and locks it so two people saving it are handled one after
   * the other.
   */
  private async loadForUpdate(manager: EntityManager, user: AuthUser, id: number) {
    await manager
      .getRepository(PurchaseOrder)
      .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    const po = await manager
      .getRepository(PurchaseOrder)
      .findOne({ where: { id }, relations: { items: true }, order: { items: { lineNo: 'ASC' } } });
    if (!po) throw new NotFoundException('Purchase order not found');
    if (po.siteId !== user.siteId) {
      throw new ForbiddenException(
        'This purchase order belongs to another site. Log in to that site to change it.',
      );
    }
    if (po.isCancelled) {
      throw new ConflictException(`${po.poNo} is cancelled and cannot be changed`);
    }
    return po;
  }

  /** Stores a complete copy of the order as it is now. */
  private async keepRevision(manager: EntityManager, user: AuthUser, po: PurchaseOrder) {
    await manager.getRepository(PurchaseOrderRevision).insert({
      purchaseOrderId: po.id,
      revNo: po.revNo,
      snapshot: auditSnapshot(po) as object,
      createdBy: user.username,
    });
  }

  /**
   * An indent with a live PO is ORDERED; it goes back to OPEN when its last PO is cancelled. A
   * CLOSED indent is left alone.
   */
  private async setIndentStatus(
    manager: EntityManager,
    user: AuthUser,
    siteId: number,
    indentNo: string | null,
  ) {
    if (!indentNo) return;
    const indent = await manager.getRepository(Indent).findOneBy({ siteId, indentNo });
    if (!indent || indent.status === 'CLOSED') return;
    const hasLiveOrder = await manager
      .getRepository(PurchaseOrder)
      .exist({ where: { siteId, indentNo, isCancelled: false } });
    const status = hasLiveOrder ? 'ORDERED' : 'OPEN';
    if (status === indent.status) return;
    await manager.getRepository(Indent).update(indent.id, { status });
    await this.audit.log(
      manager,
      user,
      'indent',
      indent.id,
      'UPDATE',
      { status: indent.status },
      { status },
    );
  }

  /**
   * Turns what the user typed (dto) into a checked and calculated order. Used by create and
   * update.
   */
  private async build(
    manager: EntityManager,
    user: AuthUser,
    dto: PurchaseOrderDto,
    existing?: PurchaseOrder,
  ): Promise<PurchaseOrder> {
    const site = await manager.getRepository(Site).findOneByOrFail({ id: user.siteId });
    const supplier = await manager.getRepository(Supplier).findOneBy({ id: dto.supplierId });
    if (!supplier) throw new BadRequestException('Select a supplier');

    // Legacy: "Delivery date cannot be today's date". A date before the PO date makes no sense
    // either.
    if (dto.deliveryDate <= dto.poDate) {
      throw new BadRequestException('The delivery date must be after the PO date');
    }

    // An order that keeps its supplier also keeps the GSTIN and GST type it was made with.
    const isSameSupplier = existing?.supplierId === supplier.id;
    const supplierGstin = isSameSupplier ? existing!.supplierGstin : supplier.gstin;
    const gstType = isSameSupplier
      ? (existing!.gstType as GstType)
      : decideGstType(supplierGstin, site.stateCode);

    const items = await resolveItems(
      manager,
      dto.items.map((line) => line.itemCode),
    );
    const lines = dto.items.map((line, index) =>
      this.buildLine(manager, line, index + 1, items.get(norm(line.itemCode))!),
    );

    return manager.getRepository(PurchaseOrder).create({
      siteId: site.id,
      poDate: dto.poDate,
      orderType: dto.orderType,
      materialType: normOrNull(dto.materialType),
      deliveryDate: dto.deliveryDate,

      supplierId: supplier.id,
      supplierName: supplier.name,
      supplierGstin,
      supplierAddress: textOrNull(dto.supplierAddress) ?? (existing ? null : supplier.address),
      supplierContactPerson: normOrNull(dto.supplierContactPerson),
      supplierContactNo: textOrNull(dto.supplierContactNo),
      supplierEmail: textOrNull(dto.supplierEmail),

      siteContactPerson: norm(dto.siteContactPerson),
      siteContactNo: dto.siteContactNo.trim(),
      billingAddress: textOrNull(dto.billingAddress),
      shippingAddress: textOrNull(dto.shippingAddress),

      indentNo: norm(dto.indentNo),
      indentDate: dto.indentDate ?? null,
      indentApprovedBy: norm(dto.indentApprovedBy),

      gstType,
      remarks: textOrNull(dto.remarks),
      terms: (dto.terms ?? []).map((term) => term.trim()).filter(Boolean),
      totalAmount: poTotals(lines, gstType).total,
      items: lines,
    });
  }

  /** One item line with its amount and GST. */
  private buildLine(
    manager: EntityManager,
    line: PurchaseOrderItemDto,
    lineNo: number,
    item: Item,
  ): PurchaseOrderItem {
    const orderQty = line.orderQty;
    const rate = line.rate;
    const discountPct = line.discountPct ?? 0;
    const gstPct = line.gstPct ?? item.gstRate;
    const { amount, gstAmount } = calcPoLine({ orderQty, rate, discountPct, gstPct });

    return manager.getRepository(PurchaseOrderItem).create({
      lineNo,
      itemCode: item.code,
      itemDescription: item.description,
      unit: item.unit,
      hsnNo: normOrNull(line.hsnNo) ?? item.hsnCode,
      make: normOrNull(line.make),
      size: normOrNull(line.size),
      remarks: textOrNull(line.remarks),
      orderQty,
      rate,
      discountPct,
      gstPct,
      amount,
      gstAmount,
    });
  }
}
