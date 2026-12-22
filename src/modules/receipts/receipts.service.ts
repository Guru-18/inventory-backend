import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService, auditSnapshot } from '../../common/audit.service';
import { AuthUser } from '../../common/auth/roles.decorator';
import { calcLine, cleanVehicleNo, decideGstType, GstType, mrnLineKey, repeatedItems, sameLineInputs, toStockQty } from '../../common/calc/receipt-calc';
import { resolveItems } from '../../common/item-resolver';
import { NumberingService } from '../../common/numbering.service';
import { Page } from '../../common/pagination';
import { norm, normOrNull } from '../../common/text';
import { Site } from '../sites/site.entity';
import { Supplier, SupplierType } from '../suppliers/supplier.entity';
import { Role } from '../users/user.entity';
import { lockedMrnChanges } from './receipt-edit-rules';
import { CreateReceiptDto, ReceiptListQuery } from './receipts.dto';
import { Receipt, ReceiptLine } from './receipt.entity';

const RECEIPT_TYPE: Record<SupplierType, string> = {
  [SupplierType.SUPPLIER]: 'PURCHASE',
  [SupplierType.CASH]: 'PURCHASE',
  [SupplierType.SITE]: 'TRANSFER',
  [SupplierType.RENTAL]: 'RENTAL',
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/** MRN - port of ReceiptForm.frm (New MRN / Edit MRN / View MRN). */
@Injectable()
export class ReceiptsService {
  constructor(
    private readonly ds: DataSource,
    private readonly numbering: NumberingService,
    private readonly audit: AuditService,
  ) {}

  async list(siteId: number, q: ReceiptListQuery): Promise<Page<Receipt>> {
    const page = q.page ?? 1, pageSize = q.pageSize ?? 50;
    const qb = this.ds.getRepository(Receipt).createQueryBuilder('r').where('r.siteId = :siteId', { siteId });
    if (q.from) qb.andWhere('r.date >= :from', { from: q.from });
    if (q.to) qb.andWhere('r.date <= :to', { to: q.to });
    if (q.q) {
      qb.andWhere('(r.supplierName ILIKE :q OR r.invoiceNo ILIKE :q OR r.challanNo ILIKE :q OR CAST(r.rvNo AS text) = :exact)', {
        q: `%${q.q}%`, exact: q.q,
      });
    }
    const [items, total] = await qb.orderBy('r.rvNo', 'DESC').skip((page - 1) * pageSize).take(pageSize).getManyAndCount();
    return { items, total, page, pageSize };
  }

  async get(siteId: number, rvNo: number) {
    const r = await this.ds.getRepository(Receipt).findOne({
      where: { siteId, rvNo }, relations: { lines: true }, order: { lines: { lineNo: 'ASC' } },
    });
    if (!r) throw new NotFoundException(`MRN ${rvNo} not found`);
    return r;
  }

  /** IsDuplicateMRN: same supplier + invoice no + challan no at this site. */
  private async findDuplicate(em: EntityManager, siteId: number, supplierName: string, invoiceNo: string | null, challanNo: string | null, excludeId?: number) {
    const qb = em.getRepository(Receipt).createQueryBuilder('r')
      .where('r.siteId = :siteId AND r.supplierName = :supplierName', { siteId, supplierName })
      .andWhere('COALESCE(r.invoiceNo, \'\') = :inv AND COALESCE(r.challanNo, \'\') = :ch', { inv: invoiceNo ?? '', ch: challanNo ?? '' });
    if (excludeId) qb.andWhere('r.id <> :excludeId', { excludeId });
    return qb.getOne();
  }

  async create(user: AuthUser, dto: CreateReceiptDto) {
    return this.ds.transaction(async (em) => {
      const receipt = await this.build(em, user, dto);
      receipt.rvNo = await this.numbering.next(em, user.siteId, 'RECEIPT');
      receipt.createdBy = user.username;
      const saved = await em.getRepository(Receipt).save(receipt);
      await this.audit.log(em, user, 'receipt', saved.id, 'CREATE', null, { rvNo: saved.rvNo });
      return saved;
    });
  }

  async update(user: AuthUser, rvNo: number, dto: CreateReceiptDto) {
    return this.ds.transaction(async (em) => {
      // Lock the header first so two people saving the same MRN are handled one after the other.
      await em.getRepository(Receipt).findOne({ where: { siteId: user.siteId, rvNo }, lock: { mode: 'pessimistic_write' } });
      const existing = await em.getRepository(Receipt).findOne({ where: { siteId: user.siteId, rvNo }, relations: { lines: true } });
      if (!existing) throw new NotFoundException(`MRN ${rvNo} not found`);
      const before = auditSnapshot(existing);
      const next = await this.build(em, user, dto, existing);
      // Lines get new ids on every save; build() uses that to detect an edit made from an outdated screen.
      if (user.role === Role.USER) {
        const locked = lockedMrnChanges(existing, next, dto);
        if (locked.length) throw new ForbiddenException(`Only an admin can change this on a saved MRN: ${locked.join(', ')}`);
      }
      await em.getRepository(ReceiptLine).delete({ receiptId: existing.id });
      const merged = em.getRepository(Receipt).merge(existing, { ...next, id: existing.id, rvNo, updatedBy: user.username });
      merged.lines = next.lines;
      const saved = await em.getRepository(Receipt).save(merged);
      await this.audit.log(em, user, 'receipt', saved.id, 'UPDATE', before, { ...dto });
      return saved;
    });
  }

  async remove(user: AuthUser, rvNo: number) {
    return this.ds.transaction(async (em) => {
      const existing = await em.getRepository(Receipt).findOne({ where: { siteId: user.siteId, rvNo }, relations: { lines: true } });
      if (!existing) throw new NotFoundException();
      await em.getRepository(Receipt).delete(existing.id);
      await this.audit.log(em, user, 'receipt', existing.id, 'DELETE', existing, null);
      return { ok: true };
    });
  }

  /**
   * Validates + calculates; shared by create and update. When editing, anything the user did not change
   * keeps its stored value (amounts, GST type, receipt type, unit, description), see sameLineInputs.
   */
  private async build(em: EntityManager, user: AuthUser, dto: CreateReceiptDto, existing?: Receipt): Promise<Receipt> {
    const site = await em.getRepository(Site).findOneByOrFail({ id: user.siteId });

    let supplier: Supplier | null = null;
    if (dto.supplierId) supplier = await em.getRepository(Supplier).findOneBy({ id: dto.supplierId });
    else if (dto.supplierName) supplier = await em.getRepository(Supplier).findOneBy({ name: norm(dto.supplierName) });
    if (!supplier && !dto.supplierName) throw new BadRequestException('Select a supplier');
    const sameSupplier = !!existing && (existing.supplierId ? supplier?.id === existing.supplierId : norm(dto.supplierName) === existing.supplierName);
    const sameGstin = sameSupplier && normOrNull(dto.supplierGstin) === existing!.supplierGstin;
    const supplierName = sameSupplier ? existing!.supplierName : supplier?.name ?? norm(dto.supplierName);
    const supplierGstin = sameGstin ? existing!.supplierGstin : normOrNull(dto.supplierGstin) ?? supplier?.gstin ?? null;

    const invoiceNo = normOrNull(dto.invoiceNo);
    const challanNo = normOrNull(dto.challanNo);
    if (!invoiceNo && !challanNo) throw new BadRequestException('Enter an invoice number or a challan number');

    // The VBA checked duplicates only for a new MRN; on edit, check only when the supplier / invoice / challan changed.
    const sameBill = sameSupplier && invoiceNo === existing!.invoiceNo && challanNo === existing!.challanNo;
    if (!dto.allowDuplicate && !sameBill) {
      const dup = await this.findDuplicate(em, site.id, supplierName, invoiceNo, challanNo, existing?.id);
      if (dup) {
        throw new ConflictException({
          message: 'Duplicate MRN: this supplier invoice/challan is already entered',
          duplicate: { rvNo: dup.rvNo, date: dup.date, supplierName: dup.supplierName, invoiceNo: dup.invoiceNo, challanNo: dup.challanNo, grossAmount: dup.grossAmount },
        });
      }
    }

    const oldLines = new Map((existing?.lines ?? []).map((l) => [l.id, l]));
    const sentIds = dto.lines.filter((l) => l.id !== undefined).map((l) => l.id!);
    if (sentIds.some((id) => !oldLines.has(id)) || new Set(sentIds).size !== sentIds.length) {
      throw new ConflictException('This MRN was changed by someone else. Reload the page and make your changes again.');
    }

    const codes = dto.lines.map((l) => norm(l.itemCode));
    const repeated = repeatedItems(dto.lines.map((l, i) => mrnLineKey({ itemCode: codes[i], rate: l.rate })), existing?.lines.map(mrnLineKey));
    if (repeated.length) throw new BadRequestException(`The same item is added twice at the same rate: ${repeated.join(', ')}`);
    const items = await resolveItems(em, codes);
    const gstType = sameGstin ? existing!.gstType as GstType : decideGstType(supplierGstin, site.stateCode);
    let keptLines = 0;

    const lines = dto.lines.map((l, idx) => {
      const item = items.get(norm(l.itemCode))!;
      const old = l.id !== undefined ? oldLines.get(l.id) : undefined;
      const oldItem = old?.itemCode === item.code ? old : undefined; // same item: keep its unit / description as billed
      const oldGst = oldItem ? oldItem.cgstRate + oldItem.sgstRate + oldItem.igstRate : undefined;
      const text = { make: normOrNull(l.make), size: normOrNull(l.size) };
      const inputs = {
        itemCode: item.code, invoiceQty: l.invoiceQty, acceptedQty: l.acceptedQty, tolerancePct: l.tolerancePct ?? 0,
        rate: l.rate, discountPct: l.discountPct ?? 0, gstRatePct: l.gstRatePct ?? oldGst ?? item.gstRate,
      };
      if (oldItem && gstType === existing!.gstType && sameLineInputs(inputs, { ...oldItem, gstRatePct: oldGst! })) {
        keptLines++;
        const { id: _id, createdAt: _c, updatedAt: _u, receiptId: _r, receipt: _p, ...stored } = oldItem;
        return em.getRepository(ReceiptLine).create({ ...stored, ...text, lineNo: idx + 1, hsnCode: normOrNull(l.hsnCode) });
      }
      if (l.acceptedQty > l.invoiceQty * (1 + (l.tolerancePct ?? 0) / 100) && l.invoiceQty > 0) {
        throw new BadRequestException(`Line ${idx + 1}: accepted qty is more than invoice qty`);
      }
      const c = calcLine({
        ...inputs, gstType,
      });
      return em.getRepository(ReceiptLine).create({
        lineNo: idx + 1,
        itemId: item.id,
        itemCode: item.code,
        itemDescription: oldItem?.itemDescription ?? item.description,
        hsnCode: normOrNull(l.hsnCode) ?? (oldItem ? null : item.hsnCode),
        ...text,
        unit: oldItem?.unit ?? item.unit,
        invoiceQty: l.invoiceQty,
        acceptedQty: l.acceptedQty,
        stockQty: toStockQty(l.acceptedQty, item.conversion1, item.conversion2),
        tolerancePct: l.tolerancePct ?? 0,
        rate: l.rate,
        discountPct: l.discountPct ?? 0,
        amount: c.amount,
        cgstRate: c.cgstRate, cgstAmount: c.cgstAmount,
        sgstRate: c.sgstRate, sgstAmount: c.sgstAmount,
        igstRate: c.igstRate, igstAmount: c.igstAmount,
        lineTotal: c.lineTotal,
        materialHead: oldItem ? oldItem.materialHead : item.materialHead,
      });
    });

    const gross = dto.grossWeight ?? 0, tare = dto.tareWeight ?? 0, moisture = dto.moistureDeduction ?? 0;
    const tcs = dto.tcsAmount ?? 0;
    const sameTotal = !!existing && keptLines === lines.length && lines.length === existing.lines.length && tcs === existing.tcsAmount;
    return em.getRepository(Receipt).create({
      siteId: site.id,
      date: dto.date,
      gateEntryNo: normOrNull(dto.gateEntryNo),
      supplierId: supplier?.id ?? null,
      supplierName,
      supplierGstin,
      receiptType: sameSupplier ? existing!.receiptType : supplier ? RECEIPT_TYPE[supplier.type] : 'NOT KNOWN',
      gstType,
      challanNo, challanDate: dto.challanDate ?? null,
      invoiceNo, invoiceDate: dto.invoiceDate ?? null,
      poNo: normOrNull(dto.poNo),
      weighSlipNo: normOrNull(dto.weighSlipNo),
      transportationMode: normOrNull(dto.transportationMode),
      vehicleNo: dto.vehicleNo ? cleanVehicleNo(dto.vehicleNo) : null,
      grossWeight: gross, vehicleInDate: dto.vehicleInDate ?? null,
      tareWeight: tare, tareWeightDate: dto.tareWeightDate ?? null,
      moistureDeduction: moisture,
      netReceiptWeight: Math.max(0, gross - tare - moisture),
      vehicleTimeIn: dto.vehicleTimeIn ?? null, vehicleTimeOut: dto.vehicleTimeOut ?? null,
      ewayBillNo: normOrNull(dto.ewayBillNo),
      operatorName: normOrNull(dto.operatorName),
      remarks: dto.remarks?.trim() || null,
      tcsAmount: tcs,
      grossAmount: sameTotal ? existing!.grossAmount : round2(lines.reduce((s, l) => s + l.lineTotal, 0) + tcs),
      lines,
    });
  }
}
