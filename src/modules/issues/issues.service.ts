import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService, auditSnapshot } from '../../common/audit.service';
import { AuthUser } from '../../common/auth/roles.decorator';
import { calcIssueLine, isChargeable, stockShortages } from '../../common/calc/issue-calc';
import { cleanVehicleNo, repeatedItems } from '../../common/calc/receipt-calc';
import { resolveItems } from '../../common/item-resolver';
import { NumberingService } from '../../common/numbering.service';
import { Page } from '../../common/pagination';
import { norm, normOrNull } from '../../common/text';
import { ReceiptListQuery } from '../receipts/receipts.dto';
import { Site } from '../sites/site.entity';
import { StockService } from '../stock/stock.service';
import { CreateIssueDto } from './issues.dto';
import { Issue, IssueLine } from './issue.entity';

/** Issue slips - port of Issueform.frm (New Issue / Edit Issue). */
@Injectable()
export class IssuesService {
  constructor(
    private readonly ds: DataSource,
    private readonly numbering: NumberingService,
    private readonly audit: AuditService,
    private readonly stock: StockService,
  ) {}

  async list(siteId: number, q: ReceiptListQuery): Promise<Page<Issue>> {
    const page = q.page ?? 1, pageSize = q.pageSize ?? 50;
    const qb = this.ds.getRepository(Issue).createQueryBuilder('i').where('i.siteId = :siteId', { siteId });
    if (q.from) qb.andWhere('i.date >= :from', { from: q.from });
    if (q.to) qb.andWhere('i.date <= :to', { to: q.to });
    if (q.q) qb.andWhere('(i.contractorName ILIKE :q OR i.towerName ILIKE :q OR CAST(i.slipNo AS text) = :exact)', { q: `%${q.q}%`, exact: q.q });
    const [items, total] = await qb.orderBy('i.slipNo', 'DESC').skip((page - 1) * pageSize).take(pageSize).getManyAndCount();
    return { items, total, page, pageSize };
  }

  async get(siteId: number, slipNo: number) {
    const i = await this.ds.getRepository(Issue).findOne({
      where: { siteId, slipNo }, relations: { lines: true }, order: { lines: { lineNo: 'ASC' } },
    });
    if (!i) throw new NotFoundException(`Issue slip ${slipNo} not found`);
    return i;
  }

  async create(user: AuthUser, dto: CreateIssueDto) {
    return this.ds.transaction(async (em) => {
      const issue = await this.build(em, user, dto);
      if (dto.slipNo) {
        const exists = await em.getRepository(Issue).exist({ where: { siteId: user.siteId, slipNo: dto.slipNo } });
        if (exists) throw new ConflictException(`Issue slip ${dto.slipNo} already exists`);
        issue.slipNo = dto.slipNo;
        await this.numbering.bumpTo(em, user.siteId, 'ISSUE', dto.slipNo);
      } else {
        issue.slipNo = await this.numbering.next(em, user.siteId, 'ISSUE');
      }
      issue.createdBy = user.username;
      const warnings = await this.stockWarnings(em, user.siteId, issue.lines, []);
      const saved = await em.getRepository(Issue).save(issue);
      await this.audit.log(em, user, 'issue', saved.id, 'CREATE', null, { slipNo: saved.slipNo });
      return { ...saved, warnings };
    });
  }

  async update(user: AuthUser, slipNo: number, dto: CreateIssueDto) {
    return this.ds.transaction(async (em) => {
      // Lock the header first so two people saving the same slip are handled one after the other.
      await em.getRepository(Issue).findOne({ where: { siteId: user.siteId, slipNo }, lock: { mode: 'pessimistic_write' } });
      const existing = await em.getRepository(Issue).findOne({ where: { siteId: user.siteId, slipNo }, relations: { lines: true } });
      if (!existing) throw new NotFoundException(`Issue slip ${slipNo} not found`);
      const before = auditSnapshot(existing);
      const next = await this.build(em, user, dto, existing);
      const warnings = await this.stockWarnings(em, user.siteId, next.lines, existing.lines);
      await em.getRepository(IssueLine).delete({ issueId: existing.id });
      const merged = em.getRepository(Issue).merge(existing, { ...next, id: existing.id, slipNo });
      merged.lines = next.lines;
      const saved = await em.getRepository(Issue).save(merged);
      await this.audit.log(em, user, 'issue', saved.id, 'UPDATE', before, { ...dto });
      return { ...saved, warnings };
    });
  }

  /**
   * The VBA showed Cum. Receipt / Cum. Issue / Balance but did NOT block a save when stock was short.
   * We keep that behaviour and return warnings. To block instead, throw here (see PLAN.md decision D3).
   */
  private async stockWarnings(em: EntityManager, siteId: number, lines: IssueLine[], previous: IssueLine[]) {
    const available = new Map<string, number>();
    for (const code of new Set(lines.map((l) => l.itemCode))) {
      const { balance } = await this.stock.itemBalance(siteId, code, em);
      const prevQty = previous.filter((p) => p.itemCode === code).reduce((s, p) => s + p.qtyIssued, 0);
      available.set(code, balance + prevQty);
    }
    return stockShortages(lines, available).map((s) => `${s.itemCode}: issuing ${s.qty} but only ${s.available} in stock`);
  }

  /** Validates + calculates; shared by create and update. When editing, values the user did not change stay as stored. */
  private async build(em: EntityManager, user: AuthUser, dto: CreateIssueDto, existing?: Issue): Promise<Issue> {
    const site = await em.getRepository(Site).findOneByOrFail({ id: user.siteId });
    const towerName = normOrNull(dto.towerName), area = normOrNull(dto.area);
    if (!towerName && (!existing || existing.towerName)) throw new BadRequestException('Enter the tower name');
    if (!area && (!existing || existing.area)) throw new BadRequestException('Enter the area / cluster');

    // Lines get new ids on every save, so an unknown id means the screen was outdated.
    const oldLines = new Map((existing?.lines ?? []).map((l) => [l.id, l]));
    const sentIds = dto.lines.filter((l) => l.id !== undefined).map((l) => l.id!);
    if (sentIds.some((id) => !oldLines.has(id)) || new Set(sentIds).size !== sentIds.length) {
      throw new ConflictException('This issue slip was changed by someone else. Reload the page and make your changes again.');
    }
    const codes = dto.lines.map((l) => norm(l.itemCode));
    const repeated = repeatedItems(codes, existing?.lines.map((l) => l.itemCode));
    if (repeated.length) throw new BadRequestException(`The same item is added twice: ${repeated.join(', ')}`);
    const chargeable = isChargeable(dto.issueType);
    const items = await resolveItems(em, codes);
    const lines = dto.lines.map((l, idx) => {
      const item = items.get(norm(l.itemCode))!;
      const old = l.id !== undefined ? oldLines.get(l.id) : undefined;
      const oldItem = old?.itemCode === item.code ? old : undefined; // same item: keep its unit / description as issued
      if (l.qtyIssued <= 0 && oldItem?.qtyIssued !== l.qtyIssued) throw new BadRequestException(`Line ${idx + 1}: enter the quantity issued`);
      // Only a chargeable issue is debited to the contractor.
      const rate = chargeable ? l.rate ?? 0 : 0, gstPct = chargeable ? l.gstPct ?? 0 : 0, handlingCharge = chargeable ? l.handlingCharge ?? 0 : 0;
      const same = oldItem && oldItem.qtyIssued === l.qtyIssued && oldItem.rate === rate && oldItem.gstPct === gstPct && oldItem.handlingCharge === handlingCharge;
      const amounts = same
        ? { amount: oldItem.amount, totalAmount: oldItem.totalAmount, totalDebitAmount: oldItem.totalDebitAmount }
        : calcIssueLine({ qtyIssued: l.qtyIssued, rate, gstPct, handlingCharge });
      return em.getRepository(IssueLine).create({
        lineNo: idx + 1,
        itemId: item.id,
        itemCode: item.code,
        itemDescription: oldItem?.itemDescription ?? item.description,
        make: normOrNull(l.make),
        unit: oldItem?.unit ?? item.unit,
        qtyRequested: l.qtyRequested ?? l.qtyIssued,
        qtyIssued: l.qtyIssued,
        materialHead: oldItem ? oldItem.materialHead : item.materialHead,
        stockTransferStatus: oldItem?.stockTransferStatus ?? null,
        usedFor: normOrNull(l.usedFor),
        rate,
        gstPct,
        handlingCharge,
        ...amounts,
      });
    });
    return em.getRepository(Issue).create({
      siteId: site.id,
      date: dto.date,
      location: normOrNull(dto.location) ?? (existing && !existing.location ? null : site.name),
      towerName,
      area,
      issueType: norm(dto.issueType),
      requestedBy: norm(dto.requestedBy),
      contractorName: norm(dto.contractorName),
      receiverName: normOrNull(dto.receiverName),
      vehicleMachineNo: existing?.vehicleMachineNo && norm(dto.vehicleMachineNo) === existing.vehicleMachineNo ? existing.vehicleMachineNo : dto.vehicleMachineNo ? cleanVehicleNo(dto.vehicleMachineNo) : null,
      remarks: dto.remarks?.trim() || null,
      lines,
    });
  }
}
