import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService, auditSnapshot } from '../../common/audit.service';
import { AuthUser } from '../../common/auth/roles.decorator';
import { calcIssueLine, isChargeable, returnQtyError } from '../../common/calc/issue-calc';
import { cleanVehicleNo, repeatedItems } from '../../common/calc/receipt-calc';
import { matchSavedLines } from '../../common/document-lines';
import { resolveItems } from '../../common/item-resolver';
import { NumberingService } from '../../common/numbering.service';
import { Page } from '../../common/pagination';
import { norm, normOrNull } from '../../common/text';
import { ReceiptListQuery } from '../receipts/receipts.dto';
import { Site } from '../sites/site.entity';
import { CreateIssueReturnDto } from './issue-returns.dto';
import { IssueReturn, IssueReturnLine } from './issue-return.entity';

/** Issue returns - port of Returnform.frm (New Return / Edit Return). qtyAccepted goes back into stock (see MOVEMENTS_SQL). */
@Injectable()
export class IssueReturnsService {
  constructor(
    private readonly ds: DataSource,
    private readonly numbering: NumberingService,
    private readonly audit: AuditService,
  ) {}

  async list(siteId: number, q: ReceiptListQuery): Promise<Page<IssueReturn>> {
    const page = q.page ?? 1, pageSize = q.pageSize ?? 50;
    const qb = this.ds.getRepository(IssueReturn).createQueryBuilder('r').where('r.siteId = :siteId', { siteId });
    if (q.from) qb.andWhere('r.date >= :from', { from: q.from });
    if (q.to) qb.andWhere('r.date <= :to', { to: q.to });
    if (q.q) qb.andWhere('(r.contractorName ILIKE :q OR r.towerName ILIKE :q OR CAST(r.slipNo AS text) = :exact)', { q: `%${q.q}%`, exact: q.q });
    const [items, total] = await qb.orderBy('r.slipNo', 'DESC').skip((page - 1) * pageSize).take(pageSize).getManyAndCount();
    return { items, total, page, pageSize };
  }

  async get(siteId: number, slipNo: number) {
    const r = await this.ds.getRepository(IssueReturn).findOne({
      where: { siteId, slipNo }, relations: { lines: true }, order: { lines: { lineNo: 'ASC' } },
    });
    if (!r) throw new NotFoundException(`Return slip ${slipNo} not found`);
    return r;
  }

  async create(user: AuthUser, dto: CreateIssueReturnDto) {
    return this.ds.transaction(async (em) => {
      const ret = await this.build(em, user, dto);
      if (dto.slipNo) {
        const exists = await em.getRepository(IssueReturn).exist({ where: { siteId: user.siteId, slipNo: dto.slipNo } });
        if (exists) throw new ConflictException(`Return slip ${dto.slipNo} already exists`);
        ret.slipNo = dto.slipNo;
        await this.numbering.bumpTo(em, user.siteId, 'ISSUE_RETURN', dto.slipNo);
      } else {
        ret.slipNo = await this.numbering.next(em, user.siteId, 'ISSUE_RETURN');
      }
      ret.createdBy = user.username;
      const saved = await em.getRepository(IssueReturn).save(ret);
      await this.audit.log(em, user, 'issue_return', saved.id, 'CREATE', null, { slipNo: saved.slipNo });
      return saved;
    });
  }

  async update(user: AuthUser, slipNo: number, dto: CreateIssueReturnDto) {
    return this.ds.transaction(async (em) => {
      // Lock the header first so two people saving the same slip are handled one after the other.
      await em.getRepository(IssueReturn).findOne({ where: { siteId: user.siteId, slipNo }, lock: { mode: 'pessimistic_write' } });
      const existing = await em.getRepository(IssueReturn).findOne({ where: { siteId: user.siteId, slipNo }, relations: { lines: true } });
      if (!existing) throw new NotFoundException(`Return slip ${slipNo} not found`);
      const before = auditSnapshot(existing);
      const next = await this.build(em, user, dto, existing);
      await em.getRepository(IssueReturnLine).delete({ issueReturnId: existing.id });
      const merged = em.getRepository(IssueReturn).merge(existing, { ...next, id: existing.id, slipNo });
      merged.lines = next.lines;
      const saved = await em.getRepository(IssueReturn).save(merged);
      await this.audit.log(em, user, 'issue_return', saved.id, 'UPDATE', before, { ...dto });
      return saved;
    });
  }

  /** Validates + calculates; shared by create and update. When editing, values the user did not change stay as stored. */
  private async build(em: EntityManager, user: AuthUser, dto: CreateIssueReturnDto, existing?: IssueReturn): Promise<IssueReturn> {
    const site = await em.getRepository(Site).findOneByOrFail({ id: user.siteId });
    const towerName = normOrNull(dto.towerName), area = normOrNull(dto.area);
    if (!towerName && (!existing || existing.towerName)) throw new BadRequestException('Enter the tower name');
    if (!area && (!existing || existing.area)) throw new BadRequestException('Enter the area / cluster');

    const savedLines = matchSavedLines(existing?.lines ?? [], dto.lines, 'return slip');
    const codes = dto.lines.map((l) => norm(l.itemCode));
    const repeated = repeatedItems(codes, existing?.lines.map((l) => l.itemCode));
    if (repeated.length) throw new BadRequestException(`The same item is added twice: ${repeated.join(', ')}`);
    const items = await resolveItems(em, codes);
    const chargeable = isChargeable(dto.returnType);

    const lines = dto.lines.map((l, idx) => {
      const item = items.get(norm(l.itemCode))!;
      const old = l.id !== undefined ? savedLines.get(l.id) : undefined;
      const oldItem = old?.itemCode === item.code ? old : undefined; // same item: keep its unit / description as recorded
      const sameQty = oldItem?.qtyReturned === l.qtyReturned && oldItem.qtyAccepted === l.qtyAccepted;
      const qtyError = sameQty ? null : returnQtyError(l);
      if (qtyError) throw new BadRequestException(`Line ${idx + 1}: ${qtyError}`);
      const rate = chargeable ? l.rate ?? 0 : 0, gstPct = chargeable ? l.gstPct ?? 0 : 0;
      const same = oldItem && sameQty && oldItem.rate === rate && oldItem.gstPct === gstPct;
      // The contractor is credited for what the store accepts, not for what was brought back.
      const { amount, totalAmount } = same ? oldItem : calcIssueLine({ qtyIssued: l.qtyAccepted, rate, gstPct, handlingCharge: 0 });
      return em.getRepository(IssueReturnLine).create({
        lineNo: idx + 1,
        itemId: item.id,
        itemCode: item.code,
        itemDescription: oldItem?.itemDescription ?? item.description,
        make: normOrNull(l.make),
        unit: oldItem?.unit ?? item.unit,
        qtyReturned: l.qtyReturned,
        qtyAccepted: l.qtyAccepted,
        materialHead: oldItem ? oldItem.materialHead : item.materialHead,
        usedFor: normOrNull(l.usedFor),
        rate, gstPct, amount, totalAmount,
      });
    });

    return em.getRepository(IssueReturn).create({
      siteId: site.id,
      date: dto.date,
      location: normOrNull(dto.location) ?? (existing && !existing.location ? null : site.name),
      towerName,
      area,
      returnType: norm(dto.returnType),
      requestedBy: norm(dto.requestedBy),
      contractorName: norm(dto.contractorName),
      receiverName: normOrNull(dto.receiverName),
      vehicleMachineNo: existing?.vehicleMachineNo && norm(dto.vehicleMachineNo) === existing.vehicleMachineNo
        ? existing.vehicleMachineNo : dto.vehicleMachineNo ? cleanVehicleNo(dto.vehicleMachineNo) : null,
      remarks: dto.remarks?.trim() || null,
      lines,
    });
  }
}
