import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService, auditSnapshot } from '../../common/audit.service';
import { AuthUser } from '../../common/auth/roles.decorator';
import { stockShortages } from '../../common/calc/issue-calc';
import { calcLine, cleanVehicleNo, decideGstType, GstType, mrnLineKey, repeatedItems, toStockQty } from '../../common/calc/receipt-calc';
import { matchSavedLines } from '../../common/document-lines';
import { resolveItems } from '../../common/item-resolver';
import { NumberingService } from '../../common/numbering.service';
import { Page } from '../../common/pagination';
import { norm, normOrNull } from '../../common/text';
import { ReceiptListQuery } from '../receipts/receipts.dto';
import { Site } from '../sites/site.entity';
import { StockService } from '../stock/stock.service';
import { Supplier, SupplierType } from '../suppliers/supplier.entity';
import { Role } from '../users/user.entity';
import { lockedMonChanges } from './material-out-edit-rules';
import { CreateMaterialOutDto } from './material-out.dto';
import { MaterialOut, MaterialOutLine } from './material-out.entity';

/** MaterialOutForm.frm:229-237 */
const OUT_TYPE: Partial<Record<SupplierType, string>> = {
  [SupplierType.SUPPLIER]: 'RETURN',
  [SupplierType.SITE]: 'TRANSFER',
  [SupplierType.RENTAL]: 'RENTAL',
};
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const same = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/** MON (Material Out Note) - port of MaterialOutForm.frm. Reduces stock (see MOVEMENTS_SQL). */
@Injectable()
export class MaterialOutService {
  constructor(
    private readonly ds: DataSource,
    private readonly numbering: NumberingService,
    private readonly audit: AuditService,
    private readonly stock: StockService,
  ) {}

  async list(siteId: number, q: ReceiptListQuery): Promise<Page<MaterialOut>> {
    const page = q.page ?? 1, pageSize = q.pageSize ?? 50;
    const qb = this.ds.getRepository(MaterialOut).createQueryBuilder('m').where('m.siteId = :siteId', { siteId });
    if (q.from) qb.andWhere('m.date >= :from', { from: q.from });
    if (q.to) qb.andWhere('m.date <= :to', { to: q.to });
    if (q.q) {
      qb.andWhere('(m.partyName ILIKE :q OR m.invoiceNo ILIKE :q OR m.challanNo ILIKE :q OR CAST(m.monNo AS text) = :exact)', { q: `%${q.q}%`, exact: q.q });
    }
    const [items, total] = await qb.orderBy('m.monNo', 'DESC').skip((page - 1) * pageSize).take(pageSize).getManyAndCount();
    return { items, total, page, pageSize };
  }

  async get(siteId: number, monNo: number) {
    const m = await this.ds.getRepository(MaterialOut).findOne({
      where: { siteId, monNo }, relations: { lines: true }, order: { lines: { lineNo: 'ASC' } },
    });
    if (!m) throw new NotFoundException(`MON ${monNo} not found`);
    return m;
  }

  async create(user: AuthUser, dto: CreateMaterialOutDto) {
    return this.ds.transaction(async (em) => {
      const mon = await this.build(em, user, dto);
      mon.monNo = await this.numbering.next(em, user.siteId, 'MATERIAL_OUT');
      mon.createdBy = user.username;
      const warnings = await this.stockWarnings(em, user.siteId, mon.lines, []);
      const saved = await em.getRepository(MaterialOut).save(mon);
      await this.audit.log(em, user, 'material_out', saved.id, 'CREATE', null, { monNo: saved.monNo });
      return { ...saved, warnings };
    });
  }

  async update(user: AuthUser, monNo: number, dto: CreateMaterialOutDto) {
    return this.ds.transaction(async (em) => {
      const repo = em.getRepository(MaterialOut);
      // Lock the header first so two people saving the same MON are handled one after the other.
      await repo.findOne({ where: { siteId: user.siteId, monNo }, lock: { mode: 'pessimistic_write' } });
      const existing = await repo.findOne({ where: { siteId: user.siteId, monNo }, relations: { lines: true } });
      if (!existing) throw new NotFoundException(`MON ${monNo} not found`);
      const before = auditSnapshot(existing);
      const next = await this.build(em, user, dto, existing);
      if (user.role === Role.USER) {
        const locked = lockedMonChanges(existing, next, dto);
        if (locked.length) throw new ForbiddenException(`Only an admin can change this on a saved MON: ${locked.join(', ')}`);
      }
      const warnings = await this.stockWarnings(em, user.siteId, next.lines, existing.lines);
      await em.getRepository(MaterialOutLine).delete({ materialOutId: existing.id });
      const merged = repo.merge(existing, { ...next, id: existing.id, monNo });
      merged.lines = next.lines;
      const saved = await repo.save(merged);
      await this.audit.log(em, user, 'material_out', saved.id, 'UPDATE', before, { ...dto });
      return { ...saved, warnings };
    });
  }

  /** Same as issues (PLAN.md D3): sending out more than the stock is allowed, with a warning. */
  private async stockWarnings(em: EntityManager, siteId: number, lines: MaterialOutLine[], previous: MaterialOutLine[]) {
    const available = new Map<string, number>();
    for (const code of new Set(lines.map((l) => l.itemCode))) {
      const { balance } = await this.stock.itemBalance(siteId, code, em);
      available.set(code, balance + previous.filter((p) => p.itemCode === code).reduce((s, p) => s + p.stockQty, 0));
    }
    return stockShortages(lines.map((l) => ({ itemCode: l.itemCode, qtyIssued: l.stockQty })), available)
      .map((s) => `${s.itemCode}: sending out ${s.qty} but only ${s.available} in stock`);
  }

  /** Validates + calculates; shared by create and update. When editing, values the user did not change stay as stored. */
  private async build(em: EntityManager, user: AuthUser, dto: CreateMaterialOutDto, existing?: MaterialOut): Promise<MaterialOut> {
    const site = await em.getRepository(Site).findOneByOrFail({ id: user.siteId });
    const partyName = norm(dto.partyName);
    const party = await em.getRepository(Supplier).findOneBy({ name: partyName });
    const sameParty = existing?.partyName === partyName;
    if (!party && !sameParty) throw new BadRequestException('Select the party from the list. New suppliers and sites are added by an admin.');
    const typedGstin = normOrNull(dto.partyGstin);
    const sameGstin = sameParty && typedGstin === existing!.partyGstin;
    const partyGstin = sameGstin ? typedGstin : typedGstin ?? party?.gstin ?? null;

    const invoiceNo = norm(dto.invoiceNo), challanNo = norm(dto.challanNo);
    if (!invoiceNo) throw new BadRequestException('Enter the invoice number');
    if (!challanNo) throw new BadRequestException('Enter the challan number');
    // IsDuplicateMON (MaterialOutForm.frm:1484): same party + invoice + challan is refused.
    if (!(sameParty && invoiceNo === existing!.invoiceNo && challanNo === existing!.challanNo)) {
      const dup = await em.getRepository(MaterialOut).findOneBy({ siteId: site.id, partyName, invoiceNo, challanNo });
      if (dup && dup.id !== existing?.id) throw new ConflictException(`Duplicate MON: this party, invoice and challan are already on MON ${dup.monNo}`);
    }

    const savedLines = matchSavedLines(existing?.lines ?? [], dto.lines, 'MON');
    const codes = dto.lines.map((l) => norm(l.itemCode));
    const repeated = repeatedItems(dto.lines.map((l, i) => mrnLineKey({ itemCode: codes[i], rate: l.rate })), existing?.lines.map(mrnLineKey));
    if (repeated.length) throw new BadRequestException(`The same item is added twice at the same rate: ${repeated.join(', ')}`);
    const items = await resolveItems(em, codes);
    const gstType = sameGstin ? existing!.gstType as GstType : decideGstType(partyGstin, site.stateCode);
    let kept = 0;

    const lines = dto.lines.map((l, idx) => {
      const item = items.get(codes[idx])!;
      const old = l.id !== undefined ? savedLines.get(l.id) : undefined;
      const oldItem = old?.itemCode === item.code ? old : undefined;
      const text = { make: normOrNull(l.make), size: normOrNull(l.size), hsnCode: normOrNull(l.hsnCode) ?? (oldItem ? null : item.hsnCode) };
      const oldGst = oldItem ? oldItem.cgstRate + oldItem.sgstRate + oldItem.igstRate : undefined;
      const discountPct = l.discountPct ?? 0, gstRatePct = l.gstRatePct ?? oldGst ?? item.gstRate;
      if (oldItem && gstType === existing!.gstType && same(l.qty, oldItem.qty) && same(l.rate, oldItem.rate)
        && same(discountPct, oldItem.discountPct) && same(gstRatePct, oldGst!)) {
        kept++;
        const { id: _id, createdAt: _c, updatedAt: _u, materialOutId: _m, materialOut: _p, ...stored } = oldItem;
        return em.getRepository(MaterialOutLine).create({ ...stored, ...text, lineNo: idx + 1 });
      }
      if (l.qty <= 0) throw new BadRequestException(`Line ${idx + 1}: enter the quantity`);
      if (l.rate <= 0) throw new BadRequestException(`Line ${idx + 1}: enter the rate`);
      const { billableQty: _b, netRate: _n, ...amounts } = calcLine({ invoiceQty: l.qty, acceptedQty: l.qty, rate: l.rate, discountPct, gstRatePct, gstType });
      return em.getRepository(MaterialOutLine).create({
        lineNo: idx + 1,
        itemId: item.id,
        itemCode: item.code,
        itemDescription: oldItem?.itemDescription ?? item.description,
        ...text,
        unit: oldItem?.unit ?? item.unit,
        qty: l.qty,
        stockQty: toStockQty(l.qty, item.conversion1, item.conversion2),
        rate: l.rate,
        discountPct,
        ...amounts,
        materialHead: oldItem ? oldItem.materialHead : item.materialHead,
      });
    });

    const gross = dto.grossWeight ?? 0, tare = dto.tareWeight ?? 0;
    const sameWeights = !!existing && same(gross, existing.grossWeight) && same(tare, existing.tareWeight);
    return em.getRepository(MaterialOut).create({
      siteId: site.id,
      date: dto.date,
      gatePassNo: normOrNull(dto.gatePassNo),
      partyName,
      partyGstin,
      outType: sameParty ? existing!.outType : OUT_TYPE[party!.type] ?? 'NOT KNOWN',
      gstType,
      challanNo, challanDate: dto.challanDate ?? null,
      invoiceNo, invoiceDate: dto.invoiceDate ?? null,
      weighSlipNo: normOrNull(dto.weighSlipNo),
      transportationMode: normOrNull(dto.transportationMode),
      transporterName: normOrNull(dto.transporterName),
      transporterGstin: normOrNull(dto.transporterGstin),
      lrGrNo: normOrNull(dto.lrGrNo), lrGrDate: dto.lrGrDate ?? null,
      vehicleNo: dto.vehicleNo ? cleanVehicleNo(dto.vehicleNo) : null,
      grossWeight: gross, tareWeight: tare,
      netWeight: sameWeights ? existing!.netWeight : Math.max(0, gross - tare),
      ewayBillNo: normOrNull(dto.ewayBillNo),
      operatorName: normOrNull(dto.operatorName),
      remarks: dto.remarks?.trim() || null,
      totalAmount: existing && kept === lines.length && lines.length === existing.lines.length
        ? existing.totalAmount : round2(lines.reduce((s, l) => s + l.lineTotal, 0)),
      lines,
    });
  }
}
