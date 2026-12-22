import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService, auditSnapshot } from '../audit/audit.service';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { matchSavedLines, refuseRepeatedItems } from '../utils/helpers/document-lines';
import { resolveItems } from '../utils/helpers/item-resolver';
import { NumberingService } from '../numbering/numbering.service';
import { fetchPage, filterByDate } from '../utils/helpers/pagination';
import { PaginationResponse } from '../utils/common/interfaces/pagination.interface';
import { norm, normOrNull } from '../utils/helpers/text';
import { Item } from '../item/entity/item.entity';
import { StockService } from '../stock/stock.service';
import { CreateIndentDto } from './dto/create-indent.dto';
import { IndentLineDto } from './dto/indent-line.dto';
import { GetIndentDto } from './dto/get-indent.dto';
import { Indent } from './entity/indent.entity';
import { IndentLine } from './entity/indent-line.entity';

/**
 * Material indents - port of INDENTFORM.frm. Each line keeps the stock position of the day it was
 * raised.
 */
@Injectable()
export class IndentService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly numbering: NumberingService,
    private readonly audit: AuditService,
    private readonly stock: StockService,
  ) {}

  /** One page of the list. Lines are not loaded, so the list stays fast. */
  async list(siteId: number, query: GetIndentDto): Promise<PaginationResponse<Indent>> {
    const listQuery = this.dataSource
      .getRepository(Indent)
      .createQueryBuilder('i')
      .where('i.siteId = :siteId', { siteId });

    filterByDate(listQuery, 'i.date', query);
    if (query.status) listQuery.andWhere('i.status = :status', { status: query.status });
    if (query.q) {
      listQuery.andWhere('(i.indentNo ILIKE :q OR i.approvedBy ILIKE :q OR i.createdBy ILIKE :q)', {
        q: `%${query.q}%`,
      });
    }

    listQuery.orderBy('i.id', 'DESC');
    return fetchPage(listQuery, query);
  }

  /** One indent with its lines. */
  async get(siteId: number, indentNo: string) {
    const indent = await this.dataSource.getRepository(Indent).findOne({
      where: { siteId, indentNo: norm(indentNo) },
      relations: { lines: true },
      order: { lines: { lineNo: 'ASC' } },
    });
    if (!indent) throw new NotFoundException(`Indent ${indentNo} not found`);
    return indent;
  }

  async create(user: AuthUser, dto: CreateIndentDto) {
    return this.dataSource.transaction(async (manager) => {
      const indent = await this.build(manager, user, dto);
      const number = await this.numbering.next(manager, user.siteId, 'INDENT');
      indent.indentNo = `IND-${String(number).padStart(4, '0')}`; // IND-0001
      indent.createdBy = user.username;
      const saved = await manager.getRepository(Indent).save(indent);
      await this.audit.log(manager, user, 'indent', saved.id, 'CREATE', null, {
        indentNo: saved.indentNo,
      });
      return saved;
    });
  }

  async update(user: AuthUser, indentNo: string, dto: CreateIndentDto) {
    return this.dataSource.transaction(async (manager) => {
      const existing = await this.loadForUpdate(manager, user.siteId, indentNo);
      if (existing.status !== 'OPEN') {
        throw new ConflictException(
          `Indent ${existing.indentNo} is ${existing.status}. Only an OPEN indent can be changed.`,
        );
      }
      const before = auditSnapshot(existing);
      const next = await this.build(manager, user, dto, existing);
      await manager.getRepository(IndentLine).delete({ indentId: existing.id });
      const merged = manager.getRepository(Indent).merge(existing, { ...next, id: existing.id });
      merged.lines = next.lines;
      const saved = await manager.getRepository(Indent).save(merged);
      await this.audit.log(manager, user, 'indent', saved.id, 'UPDATE', before, { ...dto });
      return saved;
    });
  }

  /** Closes or reopens an indent. */
  async setStatus(user: AuthUser, indentNo: string, status: string) {
    return this.dataSource.transaction(async (manager) => {
      const existing = await this.loadForUpdate(manager, user.siteId, indentNo);
      await manager.getRepository(Indent).update(existing.id, { status });
      await this.audit.log(
        manager,
        user,
        'indent',
        existing.id,
        'UPDATE',
        { status: existing.status },
        { status },
      );
      return { indentNo: existing.indentNo, status };
    });
  }

  /** Loads an indent and locks it, so two people saving it are handled one after the other. */
  private async loadForUpdate(manager: EntityManager, siteId: number, indentNo: string) {
    const where = { siteId, indentNo: norm(indentNo) };
    await manager.getRepository(Indent).findOne({ where, lock: { mode: 'pessimistic_write' } });
    const existing = await manager
      .getRepository(Indent)
      .findOne({ where, relations: { lines: true } });
    if (!existing) throw new NotFoundException(`Indent ${indentNo} not found`);
    return existing;
  }

  /**
   * Turns what the user typed (dto) into a checked indent. Used by create and update.
   * A line that still has its old item keeps the item details and the stock position it was saved
   * with.
   */
  private async build(
    manager: EntityManager,
    user: AuthUser,
    dto: CreateIndentDto,
    existing?: Indent,
  ): Promise<Indent> {
    const savedLines = matchSavedLines(existing?.lines ?? [], dto.lines, 'indent');
    refuseRepeatedItems(dto.lines, existing?.lines);

    /** The saved line, if it still has the same item. */
    const findOldLine = (line: IndentLineDto) => {
      const savedLine = line.id !== undefined ? savedLines.get(line.id) : undefined;
      return savedLine?.itemCode === norm(line.itemCode) ? savedLine : undefined;
    };

    // Only new items are looked up: imported indents may hold items that are not in the item
    // master.
    const newItemCodes = dto.lines
      .filter((line) => !findOldLine(line))
      .map((line) => norm(line.itemCode));
    const items = await resolveItems(manager, newItemCodes);

    const lines: IndentLine[] = [];
    for (const [index, line] of dto.lines.entries()) {
      const oldLine = findOldLine(line);
      const itemDetails = oldLine
        ? this.itemDetailsFromSavedLine(oldLine)
        : await this.itemDetailsFromMaster(manager, user.siteId, items.get(norm(line.itemCode))!);

      lines.push(
        manager.getRepository(IndentLine).create({
          ...itemDetails,
          lineNo: index + 1,
          qtyRequired: line.qtyRequired,
          weight: line.weight ?? 0,
          consumable: line.consumable ?? false,
          technicalSpecification: line.technicalSpecification?.trim() || null,
          approvedMake: normOrNull(line.approvedMake),
          areaOfConsumption: normOrNull(line.areaOfConsumption),
          boqItemNo: normOrNull(line.boqItemNo),
          budgetRate: line.budgetRate ?? 0,
          remarks: line.remarks?.trim() || null,
        }),
      );
    }

    return manager.getRepository(Indent).create({
      siteId: user.siteId,
      date: dto.date,
      approvedBy: normOrNull(dto.approvedBy),
      lines,
    });
  }

  private itemDetailsFromSavedLine(line: IndentLine) {
    return {
      itemCode: line.itemCode,
      itemName: line.itemName,
      unit: line.unit,
      cumReceipts: line.cumReceipts,
      cumIssues: line.cumIssues,
      balance: line.balance,
    };
  }

  /** The stock position is taken once, at the moment the item is put on the indent. */
  private async itemDetailsFromMaster(manager: EntityManager, siteId: number, item: Item) {
    const stock = await this.stock.itemBalance(siteId, item.code, manager);
    return {
      itemCode: item.code,
      itemName: item.description,
      unit: item.unit,
      cumReceipts: stock.cumIn,
      cumIssues: stock.cumOut,
      balance: stock.balance,
    };
  }
}
