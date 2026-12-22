import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService, auditSnapshot } from '../../common/audit.service';
import { AuthUser } from '../../common/auth/roles.decorator';
import { repeatedItems } from '../../common/calc/receipt-calc';
import { matchSavedLines } from '../../common/document-lines';
import { resolveItems } from '../../common/item-resolver';
import { NumberingService } from '../../common/numbering.service';
import { Page } from '../../common/pagination';
import { norm, normOrNull } from '../../common/text';
import { StockService } from '../stock/stock.service';
import { CreateIndentDto, IndentListQuery } from './indents.dto';
import { Indent, IndentLine } from './indent.entity';

/** Material indents - port of INDENTFORM.frm. Each line keeps the stock position of the day it was raised. */
@Injectable()
export class IndentsService {
  constructor(
    private readonly ds: DataSource,
    private readonly numbering: NumberingService,
    private readonly audit: AuditService,
    private readonly stock: StockService,
  ) {}

  async list(siteId: number, q: IndentListQuery): Promise<Page<Indent>> {
    const page = q.page ?? 1, pageSize = q.pageSize ?? 50;
    const qb = this.ds.getRepository(Indent).createQueryBuilder('i').where('i.siteId = :siteId', { siteId });
    if (q.from) qb.andWhere('i.date >= :from', { from: q.from });
    if (q.to) qb.andWhere('i.date <= :to', { to: q.to });
    if (q.status) qb.andWhere('i.status = :status', { status: q.status });
    if (q.q) qb.andWhere('(i.indentNo ILIKE :q OR i.approvedBy ILIKE :q OR i.createdBy ILIKE :q)', { q: `%${q.q}%` });
    const [items, total] = await qb.orderBy('i.id', 'DESC').skip((page - 1) * pageSize).take(pageSize).getManyAndCount();
    return { items, total, page, pageSize };
  }

  async get(siteId: number, indentNo: string) {
    const i = await this.ds.getRepository(Indent).findOne({
      where: { siteId, indentNo: norm(indentNo) }, relations: { lines: true }, order: { lines: { lineNo: 'ASC' } },
    });
    if (!i) throw new NotFoundException(`Indent ${indentNo} not found`);
    return i;
  }

  async create(user: AuthUser, dto: CreateIndentDto) {
    return this.ds.transaction(async (em) => {
      const indent = await this.build(em, user, dto);
      indent.indentNo = `IND-${String(await this.numbering.next(em, user.siteId, 'INDENT')).padStart(4, '0')}`;
      indent.createdBy = user.username;
      const saved = await em.getRepository(Indent).save(indent);
      await this.audit.log(em, user, 'indent', saved.id, 'CREATE', null, { indentNo: saved.indentNo });
      return saved;
    });
  }

  async update(user: AuthUser, indentNo: string, dto: CreateIndentDto) {
    return this.ds.transaction(async (em) => {
      const existing = await this.lock(em, user.siteId, indentNo);
      if (existing.status !== 'OPEN') throw new ConflictException(`Indent ${existing.indentNo} is ${existing.status}. Only an OPEN indent can be changed.`);
      const before = auditSnapshot(existing);
      const next = await this.build(em, user, dto, existing);
      await em.getRepository(IndentLine).delete({ indentId: existing.id });
      const merged = em.getRepository(Indent).merge(existing, { ...next, id: existing.id });
      merged.lines = next.lines;
      const saved = await em.getRepository(Indent).save(merged);
      await this.audit.log(em, user, 'indent', saved.id, 'UPDATE', before, { ...dto });
      return saved;
    });
  }

  async setStatus(user: AuthUser, indentNo: string, status: string) {
    return this.ds.transaction(async (em) => {
      const existing = await this.lock(em, user.siteId, indentNo);
      await em.getRepository(Indent).update(existing.id, { status });
      await this.audit.log(em, user, 'indent', existing.id, 'UPDATE', { status: existing.status }, { status });
      return { indentNo: existing.indentNo, status };
    });
  }

  private async lock(em: EntityManager, siteId: number, indentNo: string) {
    const where = { siteId, indentNo: norm(indentNo) };
    await em.getRepository(Indent).findOne({ where, lock: { mode: 'pessimistic_write' } });
    const existing = await em.getRepository(Indent).findOne({ where, relations: { lines: true } });
    if (!existing) throw new NotFoundException(`Indent ${indentNo} not found`);
    return existing;
  }

  private async build(em: EntityManager, user: AuthUser, dto: CreateIndentDto, existing?: Indent): Promise<Indent> {
    const savedLines = matchSavedLines(existing?.lines ?? [], dto.lines, 'indent');
    const codes = dto.lines.map((l) => norm(l.itemCode));
    const repeated = repeatedItems(codes, existing?.lines.map((l) => l.itemCode));
    if (repeated.length) throw new BadRequestException(`The same item is added twice: ${repeated.join(', ')}`);
    // Imported indents may hold items that are not in the item master; those lines can stay as they are.
    const keptLine = (l: { id?: number }, i: number) => {
      const old = l.id !== undefined ? savedLines.get(l.id) : undefined;
      return old?.itemCode === codes[i] ? old : undefined;
    };
    const items = await resolveItems(em, codes.filter((_, i) => !keptLine(dto.lines[i], i)));
    const lines: IndentLine[] = [];
    for (const [idx, l] of dto.lines.entries()) {
      const oldItem = keptLine(l, idx);
      const item = oldItem ? { code: oldItem.itemCode, description: oldItem.itemName, unit: oldItem.unit } : items.get(codes[idx])!;
      // The stock position is taken once, when the item is put on the indent.
      const s = oldItem
        ? { cumReceipts: oldItem.cumReceipts, cumIssues: oldItem.cumIssues, balance: oldItem.balance }
        : await this.stock.itemBalance(user.siteId, item.code, em).then((b) => ({ cumReceipts: b.cumIn, cumIssues: b.cumOut, balance: b.balance }));
      lines.push(em.getRepository(IndentLine).create({
        lineNo: idx + 1, itemCode: item.code, itemName: item.description, unit: item.unit, ...s,
        qtyRequired: l.qtyRequired, weight: l.weight ?? 0, consumable: l.consumable ?? false,
        technicalSpecification: l.technicalSpecification?.trim() || null, approvedMake: normOrNull(l.approvedMake),
        areaOfConsumption: normOrNull(l.areaOfConsumption), boqItemNo: normOrNull(l.boqItemNo),
        budgetRate: l.budgetRate ?? 0, remarks: l.remarks?.trim() || null,
      }));
    }
    return em.getRepository(Indent).create({ siteId: user.siteId, date: dto.date, approvedBy: normOrNull(dto.approvedBy), lines });
  }
}
