import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService, auditSnapshot } from '../audit/audit.service';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { calcIssueLine, isChargeable, returnQtyError } from '../utils/calc/issue-calc';
import { matchSavedLines, refuseRepeatedItems } from '../utils/helpers/document-lines';
import { resolveItems } from '../utils/helpers/item-resolver';
import { NumberingService } from '../numbering/numbering.service';
import { fetchPage, filterByDate } from '../utils/helpers/pagination';
import { PaginationResponse } from '../utils/common/interfaces/pagination.interface';
import { buildSlipHeader } from '../utils/helpers/slip-header';
import { norm, normOrNull } from '../utils/helpers/text';
import { GetReceiptDto } from '../receipt/dto/get-receipt.dto';
import { Item } from '../item/entity/item.entity';
import { Site } from '../site/entity/site.entity';
import { CreateIssueReturnDto } from './dto/create-issue-return.dto';
import { IssueReturnLineDto } from './dto/issue-return-line.dto';
import { IssueReturn } from './entity/issue-return.entity';
import { IssueReturnLine } from './entity/issue-return-line.entity';

/**
 * Issue returns - port of Returnform.frm (New Return / Edit Return). qtyAccepted goes back into
 * stock (see MOVEMENTS_SQL).
 */
@Injectable()
export class IssueReturnService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly numbering: NumberingService,
    private readonly audit: AuditService,
  ) {}

  /** One page of the list. Lines are not loaded, so the list stays fast. */
  async list(siteId: number, query: GetReceiptDto): Promise<PaginationResponse<IssueReturn>> {
    const listQuery = this.dataSource
      .getRepository(IssueReturn)
      .createQueryBuilder('r')
      .where('r.siteId = :siteId', { siteId });

    filterByDate(listQuery, 'r.date', query);
    if (query.q) {
      listQuery.andWhere(
        '(r.contractorName ILIKE :q OR r.towerName ILIKE :q OR CAST(r.slipNo AS text) = :exact)',
        { q: `%${query.q}%`, exact: query.q },
      );
    }

    listQuery.orderBy('r.slipNo', 'DESC');
    return fetchPage(listQuery, query);
  }

  /** One Return slip with its lines. */
  async get(siteId: number, slipNo: number) {
    const issueReturn = await this.dataSource.getRepository(IssueReturn).findOne({
      where: { siteId, slipNo },
      relations: { lines: true },
      order: { lines: { lineNo: 'ASC' } },
    });
    if (!issueReturn) throw new NotFoundException(`Return slip ${slipNo} not found`);
    return issueReturn;
  }

  async create(user: AuthUser, dto: CreateIssueReturnDto) {
    return this.dataSource.transaction(async (manager) => {
      const issueReturn = await this.build(manager, user, dto);
      issueReturn.slipNo = await this.takeSlipNo(manager, user.siteId, dto.slipNo);
      issueReturn.createdBy = user.username;
      const saved = await manager.getRepository(IssueReturn).save(issueReturn);
      await this.audit.log(manager, user, 'issue_return', saved.id, 'CREATE', null, {
        slipNo: saved.slipNo,
      });
      return saved;
    });
  }

  async update(user: AuthUser, slipNo: number, dto: CreateIssueReturnDto) {
    return this.dataSource.transaction(async (manager) => {
      const existing = await this.loadForUpdate(manager, user.siteId, slipNo);
      const before = auditSnapshot(existing);
      const next = await this.build(manager, user, dto, existing);
      await manager.getRepository(IssueReturnLine).delete({ issueReturnId: existing.id });
      const merged = manager
        .getRepository(IssueReturn)
        .merge(existing, { ...next, id: existing.id, slipNo });
      merged.lines = next.lines;
      const saved = await manager.getRepository(IssueReturn).save(merged);
      await this.audit.log(manager, user, 'issue_return', saved.id, 'UPDATE', before, { ...dto });
      return saved;
    });
  }

  /** The number typed from the paper slip, or the next free number. */
  private async takeSlipNo(manager: EntityManager, siteId: number, typedSlipNo?: number) {
    if (!typedSlipNo) return this.numbering.next(manager, siteId, 'ISSUE_RETURN');

    const isUsed = await manager
      .getRepository(IssueReturn)
      .exist({ where: { siteId, slipNo: typedSlipNo } });
    if (isUsed) throw new ConflictException(`Return slip ${typedSlipNo} already exists`);

    await this.numbering.bumpTo(manager, siteId, 'ISSUE_RETURN', typedSlipNo);
    return typedSlipNo;
  }

  /**
   * Loads a slip and locks it, so two people saving the same slip are handled one after the other.
   */
  private async loadForUpdate(manager: EntityManager, siteId: number, slipNo: number) {
    const repository = manager.getRepository(IssueReturn);
    await repository.findOne({ where: { siteId, slipNo }, lock: { mode: 'pessimistic_write' } });

    const existing = await repository.findOne({
      where: { siteId, slipNo },
      relations: { lines: true },
    });
    if (!existing) throw new NotFoundException(`Return slip ${slipNo} not found`);
    return existing;
  }

  /**
   * Turns what the user typed (dto) into a checked and calculated slip. Used by create and update.
   * When editing (`existing` is given), values the user did not change stay as they were saved.
   */
  private async build(
    manager: EntityManager,
    user: AuthUser,
    dto: CreateIssueReturnDto,
    existing?: IssueReturn,
  ): Promise<IssueReturn> {
    const site = await manager.getRepository(Site).findOneByOrFail({ id: user.siteId });
    const header = buildSlipHeader(dto, site.name, existing);

    const savedLines = matchSavedLines(existing?.lines ?? [], dto.lines, 'return slip');
    refuseRepeatedItems(dto.lines, existing?.lines);
    const items = await resolveItems(
      manager,
      dto.lines.map((line) => norm(line.itemCode)),
    );

    const chargeable = isChargeable(dto.returnType);
    const lines = dto.lines.map((line, index) => {
      const item = items.get(norm(line.itemCode))!;
      const savedLine = line.id !== undefined ? savedLines.get(line.id) : undefined;
      return this.buildLine(manager, line, index + 1, item, chargeable, savedLine);
    });

    return manager.getRepository(IssueReturn).create({
      ...header,
      siteId: site.id,
      date: dto.date,
      returnType: norm(dto.returnType),
      lines,
    });
  }

  /**
   * One item line. If the amount-driving values are unchanged, the saved amounts stay as they are.
   */
  private buildLine(
    manager: EntityManager,
    line: IssueReturnLineDto,
    lineNo: number,
    item: Item,
    chargeable: boolean,
    savedLine?: IssueReturnLine,
  ): IssueReturnLine {
    // If the line still has the same item, it keeps the unit and description it was saved with.
    const oldLine = savedLine?.itemCode === item.code ? savedLine : undefined;

    const isQtyUnchanged =
      oldLine?.qtyReturned === line.qtyReturned && oldLine.qtyAccepted === line.qtyAccepted;
    const qtyError = isQtyUnchanged ? null : returnQtyError(line);
    if (qtyError) throw new BadRequestException(`Line ${lineNo}: ${qtyError}`);

    const rate = chargeable ? (line.rate ?? 0) : 0;
    const gstPct = chargeable ? (line.gstPct ?? 0) : 0;

    // The contractor is credited for what the store accepts, not for what was brought back.
    const canKeepAmounts =
      oldLine && isQtyUnchanged && oldLine.rate === rate && oldLine.gstPct === gstPct;
    const amounts = canKeepAmounts
      ? oldLine
      : calcIssueLine({ qtyIssued: line.qtyAccepted, rate, gstPct, handlingCharge: 0 });

    return manager.getRepository(IssueReturnLine).create({
      lineNo,
      itemId: item.id,
      itemCode: item.code,
      itemDescription: oldLine?.itemDescription ?? item.description,
      make: normOrNull(line.make),
      unit: oldLine?.unit ?? item.unit,
      materialHead: oldLine ? oldLine.materialHead : item.materialHead,
      usedFor: normOrNull(line.usedFor),
      qtyReturned: line.qtyReturned,
      qtyAccepted: line.qtyAccepted,
      rate,
      gstPct,
      amount: amounts.amount,
      totalAmount: amounts.totalAmount,
    });
  }
}
