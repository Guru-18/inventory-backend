import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService, auditSnapshot } from '../../common/audit.service';
import { AuthUser } from '../../common/auth/roles.decorator';
import { calcIssueLine, isChargeable, stockShortages } from '../../common/calc/issue-calc';
import { matchSavedLines, refuseRepeatedItems } from '../../common/document-lines';
import { resolveItems } from '../../common/item-resolver';
import { NumberingService } from '../../common/numbering.service';
import { fetchPage, filterByDate, Page } from '../../common/pagination';
import { buildSlipHeader } from '../../common/slip-header';
import { norm, normOrNull } from '../../common/text';
import { ReceiptListQuery } from '../receipts/receipts.dto';
import { Item } from '../items/item.entity';
import { Site } from '../sites/site.entity';
import { StockService } from '../stock/stock.service';
import { CreateIssueDto, IssueLineDto } from './issues.dto';
import { Issue, IssueLine } from './issue.entity';

/** Issue slips - port of Issueform.frm (New Issue / Edit Issue). */
@Injectable()
export class IssuesService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly numbering: NumberingService,
    private readonly audit: AuditService,
    private readonly stock: StockService,
  ) {}

  /** One page of the list. Lines are not loaded, so the list stays fast. */
  async list(siteId: number, query: ReceiptListQuery): Promise<Page<Issue>> {
    const listQuery = this.dataSource
      .getRepository(Issue)
      .createQueryBuilder('i')
      .where('i.siteId = :siteId', { siteId });

    filterByDate(listQuery, 'i.date', query);
    if (query.q) {
      listQuery.andWhere(
        '(i.contractorName ILIKE :q OR i.towerName ILIKE :q OR CAST(i.slipNo AS text) = :exact)',
        { q: `%${query.q}%`, exact: query.q },
      );
    }

    listQuery.orderBy('i.slipNo', 'DESC');
    return fetchPage(listQuery, query);
  }

  /** One Issue slip with its lines. */
  async get(siteId: number, slipNo: number) {
    const issue = await this.dataSource.getRepository(Issue).findOne({
      where: { siteId, slipNo },
      relations: { lines: true },
      order: { lines: { lineNo: 'ASC' } },
    });
    if (!issue) throw new NotFoundException(`Issue slip ${slipNo} not found`);
    return issue;
  }

  async create(user: AuthUser, dto: CreateIssueDto) {
    return this.dataSource.transaction(async (manager) => {
      const issue = await this.build(manager, user, dto);
      issue.slipNo = await this.takeSlipNo(manager, user.siteId, dto.slipNo);
      issue.createdBy = user.username;
      const warnings = await this.stockWarnings(manager, user.siteId, issue.lines, []);
      const saved = await manager.getRepository(Issue).save(issue);
      await this.audit.log(manager, user, 'issue', saved.id, 'CREATE', null, {
        slipNo: saved.slipNo,
      });
      return { ...saved, warnings };
    });
  }

  async update(user: AuthUser, slipNo: number, dto: CreateIssueDto) {
    return this.dataSource.transaction(async (manager) => {
      const existing = await this.loadForUpdate(manager, user.siteId, slipNo);
      const before = auditSnapshot(existing);
      const next = await this.build(manager, user, dto, existing);
      const warnings = await this.stockWarnings(manager, user.siteId, next.lines, existing.lines);
      await manager.getRepository(IssueLine).delete({ issueId: existing.id });
      const merged = manager
        .getRepository(Issue)
        .merge(existing, { ...next, id: existing.id, slipNo });
      merged.lines = next.lines;
      const saved = await manager.getRepository(Issue).save(merged);
      await this.audit.log(manager, user, 'issue', saved.id, 'UPDATE', before, { ...dto });
      return { ...saved, warnings };
    });
  }

  /** The number typed from the paper slip, or the next free number. */
  private async takeSlipNo(manager: EntityManager, siteId: number, typedSlipNo?: number) {
    if (!typedSlipNo) return this.numbering.next(manager, siteId, 'ISSUE');

    const isUsed = await manager
      .getRepository(Issue)
      .exist({ where: { siteId, slipNo: typedSlipNo } });
    if (isUsed) throw new ConflictException(`Issue slip ${typedSlipNo} already exists`);

    await this.numbering.bumpTo(manager, siteId, 'ISSUE', typedSlipNo);
    return typedSlipNo;
  }

  /**
   * Loads a slip and locks it, so two people saving the same slip are handled one after the other.
   */
  private async loadForUpdate(manager: EntityManager, siteId: number, slipNo: number) {
    const repository = manager.getRepository(Issue);
    await repository.findOne({ where: { siteId, slipNo }, lock: { mode: 'pessimistic_write' } });

    const existing = await repository.findOne({
      where: { siteId, slipNo },
      relations: { lines: true },
    });
    if (!existing) throw new NotFoundException(`Issue slip ${slipNo} not found`);
    return existing;
  }

  /**
   * The VBA showed Cum. Receipt / Cum. Issue / Balance but did NOT block a save when stock was
   * short.
   * We keep that behaviour and return warnings. To block instead, throw here (see docs/PROGRESS.md
   * decision D3).
   */
  private async stockWarnings(
    manager: EntityManager,
    siteId: number,
    lines: IssueLine[],
    savedLines: IssueLine[],
  ) {
    const available = await this.stock.availableStock(
      manager,
      siteId,
      lines.map((line) => line.itemCode),
      savedLines.map((line) => ({ itemCode: line.itemCode, qty: line.qtyIssued })),
    );
    return stockShortages(lines, available).map(
      ({ itemCode, qty, available }) =>
        `${itemCode}: issuing ${qty} but only ${available} in stock`,
    );
  }

  /**
   * Turns what the user typed (dto) into a checked and calculated slip. Used by create and update.
   * When editing (`existing` is given), values the user did not change stay as they were saved.
   */
  private async build(
    manager: EntityManager,
    user: AuthUser,
    dto: CreateIssueDto,
    existing?: Issue,
  ): Promise<Issue> {
    const site = await manager.getRepository(Site).findOneByOrFail({ id: user.siteId });
    const header = buildSlipHeader(dto, site.name, existing);

    const savedLines = matchSavedLines(existing?.lines ?? [], dto.lines, 'issue slip');
    refuseRepeatedItems(dto.lines, existing?.lines);
    const items = await resolveItems(
      manager,
      dto.lines.map((line) => norm(line.itemCode)),
    );

    const chargeable = isChargeable(dto.issueType);
    const lines = dto.lines.map((line, index) => {
      const item = items.get(norm(line.itemCode))!;
      const savedLine = line.id !== undefined ? savedLines.get(line.id) : undefined;
      return this.buildLine(manager, line, index + 1, item, chargeable, savedLine);
    });

    return manager.getRepository(Issue).create({
      ...header,
      siteId: site.id,
      date: dto.date,
      issueType: norm(dto.issueType),
      lines,
    });
  }

  /**
   * One item line. If the amount-driving values are unchanged, the saved amounts stay as they are.
   */
  private buildLine(
    manager: EntityManager,
    line: IssueLineDto,
    lineNo: number,
    item: Item,
    chargeable: boolean,
    savedLine?: IssueLine,
  ): IssueLine {
    // If the line still has the same item, it keeps the unit and description it was saved with.
    const oldLine = savedLine?.itemCode === item.code ? savedLine : undefined;

    // 0 is accepted only on an old line that was already saved with 0.
    const isQtyUnchanged = oldLine?.qtyIssued === line.qtyIssued;
    if (line.qtyIssued <= 0 && !isQtyUnchanged) {
      throw new BadRequestException(`Line ${lineNo}: enter the quantity issued`);
    }

    // Only a chargeable issue is debited to the contractor.
    const rate = chargeable ? (line.rate ?? 0) : 0;
    const gstPct = chargeable ? (line.gstPct ?? 0) : 0;
    const handlingCharge = chargeable ? (line.handlingCharge ?? 0) : 0;

    const canKeepAmounts =
      oldLine &&
      isQtyUnchanged &&
      oldLine.rate === rate &&
      oldLine.gstPct === gstPct &&
      oldLine.handlingCharge === handlingCharge;
    const amounts = canKeepAmounts
      ? oldLine
      : calcIssueLine({ qtyIssued: line.qtyIssued, rate, gstPct, handlingCharge });

    return manager.getRepository(IssueLine).create({
      lineNo,
      itemId: item.id,
      itemCode: item.code,
      itemDescription: oldLine?.itemDescription ?? item.description,
      make: normOrNull(line.make),
      unit: oldLine?.unit ?? item.unit,
      materialHead: oldLine ? oldLine.materialHead : item.materialHead,
      stockTransferStatus: oldLine?.stockTransferStatus ?? null,
      usedFor: normOrNull(line.usedFor),
      qtyRequested: line.qtyRequested ?? line.qtyIssued,
      qtyIssued: line.qtyIssued,
      rate,
      gstPct,
      handlingCharge,
      amount: amounts.amount,
      totalAmount: amounts.totalAmount,
      totalDebitAmount: amounts.totalDebitAmount,
    });
  }
}
