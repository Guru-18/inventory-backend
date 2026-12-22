import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService, auditSnapshot } from '../../common/audit.service';
import { AuthUser } from '../../common/auth/roles.decorator';
import { amountInWords } from '../../common/calc/amount-words';
import { calcPoLine, poNumber, poTotals } from '../../common/calc/po-calc';
import { decideGstType, GstType } from '../../common/calc/receipt-calc';
import { resolveItems } from '../../common/item-resolver';
import { NumberingService } from '../../common/numbering.service';
import { Page } from '../../common/pagination';
import { norm, normOrNull, todayIst } from '../../common/text';
import { Indent } from '../indents/indent.entity';
import { Site } from '../sites/site.entity';
import { Supplier } from '../suppliers/supplier.entity';
import { PurchaseOrderDto, PurchaseOrderListQuery } from './purchase-orders.dto';
import { PurchaseOrder, PurchaseOrderItem, PurchaseOrderRevision } from './purchase-order.entity';

/** PO numbers run across all sites, as in the shared purchase_orders.xlsx. */
const ALL_SITES = 0;
const text = (v?: string) => v?.trim() || null;

/**
 * Purchase orders - port of PurchaseForm.frm. Each save is a revision (R0, R1 ...): the current one is in purchase_order,
 * and every saved revision is kept complete in purchase_order_revision.
 */
@Injectable()
export class PurchaseOrdersService {
  constructor(
    private readonly ds: DataSource,
    private readonly numbering: NumberingService,
    private readonly audit: AuditService,
  ) {}

  async list(siteId: number, q: PurchaseOrderListQuery): Promise<Page<PurchaseOrder & { siteName: string }>> {
    const page = q.page ?? 1, pageSize = q.pageSize ?? 50;
    const qb = this.ds.getRepository(PurchaseOrder).createQueryBuilder('p').where('TRUE');
    if (q.scope !== 'all') qb.andWhere('p.siteId = :siteId', { siteId });
    if (q.from) qb.andWhere('p.poDate >= :from', { from: q.from });
    if (q.to) qb.andWhere('p.poDate <= :to', { to: q.to });
    if (q.q) qb.andWhere('(p.poNo ILIKE :q OR p.supplierName ILIKE :q OR p.indentNo ILIKE :q)', { q: `%${q.q}%` });
    const [items, total] = await qb.orderBy('p.id', 'DESC').skip((page - 1) * pageSize).take(pageSize).getManyAndCount();
    const sites = new Map((await this.ds.getRepository(Site).find()).map((s) => [s.id, s.name]));
    return { items: items.map((p) => ({ ...p, siteName: sites.get(p.siteId) ?? '' })), total, page, pageSize };
  }

  async get(id: number) {
    const po = await this.ds.getRepository(PurchaseOrder).findOne({ where: { id }, relations: { items: true }, order: { items: { lineNo: 'ASC' } } });
    if (!po) throw new NotFoundException('Purchase order not found');
    return this.present(po);
  }

  async revisions(id: number) {
    const rows = await this.ds.getRepository(PurchaseOrderRevision).find({ where: { purchaseOrderId: id }, order: { revNo: 'DESC' } });
    return rows.map((r) => ({ revNo: r.revNo, createdAt: r.createdAt, createdBy: r.createdBy, totalAmount: (r.snapshot as PurchaseOrder).totalAmount }));
  }

  async revision(id: number, revNo: number) {
    const r = await this.ds.getRepository(PurchaseOrderRevision).findOneBy({ purchaseOrderId: id, revNo });
    if (!r) throw new NotFoundException(`Revision ${revNo} not found`);
    return this.present(r.snapshot as PurchaseOrder);
  }

  /** Adds what the view and the print need. */
  private async present(po: PurchaseOrder) {
    const site = await this.ds.getRepository(Site).findOneBy({ id: po.siteId });
    const totals = poTotals(po.items, po.gstType as GstType);
    return {
      ...po, siteName: site?.name ?? '', siteGstin: site?.gstin ?? null, siteStateCode: site?.stateCode ?? null,
      totals, amountInWords: amountInWords(totals.total),
    };
  }

  async create(user: AuthUser, dto: PurchaseOrderDto) {
    const id = await this.ds.transaction(async (em) => {
      const po = await this.build(em, user, dto);
      if (dto.number) await this.numbering.bumpTo(em, ALL_SITES, 'PURCHASE_ORDER', dto.number);
      const no = dto.number ?? (await this.numbering.next(em, ALL_SITES, 'PURCHASE_ORDER'));
      po.poNo = poNumber(dto.orderType, dto.poDate.slice(0, 4), no);
      // The running number is shared by all order types and years, so PO-2026-012 and WO-2027-012 may not both exist.
      const [used] = await em.query(`SELECT po_no FROM purchase_order WHERE split_part(po_no, '-', 3) = $1 LIMIT 1`, [po.poNo.split('-')[2]]);
      if (used) throw new ConflictException(`Number ${no} is already used by ${used.po_no}`);
      po.revNo = 0;
      po.createdBy = user.username;
      const saved = await em.getRepository(PurchaseOrder).save(po);
      await this.keepRevision(em, user, saved);
      await this.setIndentStatus(em, user, saved.siteId, saved.indentNo);
      await this.audit.log(em, user, 'purchase_order', saved.id, 'CREATE', null, { poNo: saved.poNo });
      return saved.id;
    });
    return this.get(id);
  }

  async update(user: AuthUser, id: number, dto: PurchaseOrderDto) {
    await this.ds.transaction(async (em) => {
      const existing = await this.lock(em, user, id);
      if (dto.revNo !== undefined && dto.revNo !== existing.revNo) {
        throw new ConflictException('This purchase order was changed by someone else. Reload the page and make your changes again.');
      }
      if (dto.orderType !== existing.orderType) throw new BadRequestException('The order type is part of the PO number and cannot be changed. Cancel this order and make a new one.');
      const before = auditSnapshot(existing);
      const next = await this.build(em, user, dto, existing);
      await em.getRepository(PurchaseOrderItem).delete({ purchaseOrderId: id });
      const merged = em.getRepository(PurchaseOrder).merge(existing, { ...next, id, revNo: existing.revNo + 1, revDate: todayIst() });
      merged.items = next.items;
      merged.terms = next.terms; // merge() would keep old terms at the end of a shorter list
      const saved = await em.getRepository(PurchaseOrder).save(merged);
      await this.keepRevision(em, user, saved);
      for (const no of new Set([before.indentNo, saved.indentNo])) await this.setIndentStatus(em, user, saved.siteId, no);
      await this.audit.log(em, user, 'purchase_order', id, 'UPDATE', before, { ...dto, revNo: saved.revNo });
    });
    return this.get(id);
  }

  async cancel(user: AuthUser, id: number, reason: string) {
    await this.ds.transaction(async (em) => {
      const po = await this.lock(em, user, id);
      const remarks = [po.remarks, `CANCELLED: ${reason.trim()}`].filter(Boolean).join('\n');
      await em.getRepository(PurchaseOrder).update(id, { isCancelled: true, remarks });
      await this.setIndentStatus(em, user, po.siteId, po.indentNo);
      await this.audit.log(em, user, 'purchase_order', id, 'CANCEL', { isCancelled: false }, { isCancelled: true, reason });
    });
    return this.get(id);
  }

  private async lock(em: EntityManager, user: AuthUser, id: number) {
    await em.getRepository(PurchaseOrder).findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    const po = await em.getRepository(PurchaseOrder).findOne({ where: { id }, relations: { items: true }, order: { items: { lineNo: 'ASC' } } });
    if (!po) throw new NotFoundException('Purchase order not found');
    if (po.siteId !== user.siteId) throw new ForbiddenException('This purchase order belongs to another site. Log in to that site to change it.');
    if (po.isCancelled) throw new ConflictException(`${po.poNo} is cancelled and cannot be changed`);
    return po;
  }

  private async keepRevision(em: EntityManager, user: AuthUser, po: PurchaseOrder) {
    await em.getRepository(PurchaseOrderRevision).insert({ purchaseOrderId: po.id, revNo: po.revNo, snapshot: auditSnapshot(po) as object, createdBy: user.username });
  }

  /** An indent with a live PO is ORDERED; it goes back to OPEN when its last PO is cancelled. A CLOSED indent is left alone. */
  private async setIndentStatus(em: EntityManager, user: AuthUser, siteId: number, indentNo: string | null) {
    if (!indentNo) return;
    const indent = await em.getRepository(Indent).findOneBy({ siteId, indentNo });
    if (!indent || indent.status === 'CLOSED') return;
    const live = await em.getRepository(PurchaseOrder).exist({ where: { siteId, indentNo, isCancelled: false } });
    const status = live ? 'ORDERED' : 'OPEN';
    if (status === indent.status) return;
    await em.getRepository(Indent).update(indent.id, { status });
    await this.audit.log(em, user, 'indent', indent.id, 'UPDATE', { status: indent.status }, { status });
  }

  private async build(em: EntityManager, user: AuthUser, dto: PurchaseOrderDto, existing?: PurchaseOrder): Promise<PurchaseOrder> {
    const site = await em.getRepository(Site).findOneByOrFail({ id: user.siteId });
    const supplier = await em.getRepository(Supplier).findOneBy({ id: dto.supplierId });
    if (!supplier) throw new BadRequestException('Select a supplier');
    // Legacy: "Delivery date cannot be today's date". A date before the PO date makes no sense either.
    if (dto.deliveryDate <= dto.poDate) throw new BadRequestException('The delivery date must be after the PO date');
    const sameSupplier = existing?.supplierId === supplier.id;
    const supplierGstin = sameSupplier ? existing!.supplierGstin : supplier.gstin;
    const items = await resolveItems(em, dto.items.map((i) => i.itemCode));
    const lines = dto.items.map((l, idx) => {
      const item = items.get(norm(l.itemCode))!;
      const input = { orderQty: l.orderQty, rate: l.rate, discountPct: l.discountPct ?? 0, gstPct: l.gstPct ?? item.gstRate };
      return em.getRepository(PurchaseOrderItem).create({
        lineNo: idx + 1, itemCode: item.code, itemDescription: item.description, unit: item.unit,
        hsnNo: normOrNull(l.hsnNo) ?? item.hsnCode, make: normOrNull(l.make), size: normOrNull(l.size), remarks: text(l.remarks),
        ...input, ...calcPoLine(input),
      });
    });
    const gstType = sameSupplier ? existing!.gstType as GstType : decideGstType(supplierGstin, site.stateCode);
    return em.getRepository(PurchaseOrder).create({
      siteId: site.id, poDate: dto.poDate, orderType: dto.orderType, materialType: normOrNull(dto.materialType), deliveryDate: dto.deliveryDate,
      supplierId: supplier.id, supplierName: supplier.name, supplierGstin,
      supplierAddress: text(dto.supplierAddress) ?? (existing ? null : supplier.address), supplierContactPerson: normOrNull(dto.supplierContactPerson),
      supplierContactNo: text(dto.supplierContactNo), supplierEmail: text(dto.supplierEmail),
      siteContactPerson: norm(dto.siteContactPerson), siteContactNo: dto.siteContactNo.trim(),
      billingAddress: text(dto.billingAddress), shippingAddress: text(dto.shippingAddress),
      indentNo: norm(dto.indentNo), indentDate: dto.indentDate ?? null, indentApprovedBy: norm(dto.indentApprovedBy),
      gstType, remarks: text(dto.remarks), terms: (dto.terms ?? []).map((t) => t.trim()).filter(Boolean),
      totalAmount: poTotals(lines, gstType).total, items: lines,
    });
  }
}
