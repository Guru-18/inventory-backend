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
import { stockShortages } from '../utils/calc/issue-calc';
import {
  calcLine,
  cleanVehicleNo,
  decideGstType,
  GstType,
  toStockQty,
} from '../utils/calc/receipt-calc';
import { round2 } from '../utils/calc/round';
import { matchSavedLines, refuseRepeatedItemsAtSameRate } from '../utils/helpers/document-lines';
import { resolveItems } from '../utils/helpers/item-resolver';
import { NumberingService } from '../numbering/numbering.service';
import { fetchPage, filterByDate } from '../utils/helpers/pagination';
import { PaginationResponse } from '../utils/common/interfaces/pagination.interface';
import { norm, normOrNull } from '../utils/helpers/text';
import { GetReceiptDto } from '../receipt/dto/get-receipt.dto';
import { Item } from '../item/entity/item.entity';
import { Site } from '../site/entity/site.entity';
import { StockService } from '../stock/stock.service';
import { Supplier } from '../supplier/entity/supplier.entity';
import { SupplierType } from '../utils/common/enum/supplier-type.enum';
import { UserRole } from '../utils/common/enum/user-role.enum';
import { lockedMonChanges } from './material-out-edit-rules';
import { CreateMaterialOutDto } from './dto/create-material-out.dto';
import { MaterialOutLineDto } from './dto/material-out-line.dto';
import { MaterialOut } from './entity/material-out.entity';
import { MaterialOutLine } from './entity/material-out-line.entity';

/** The kind of party decides the kind of material out (MaterialOutForm.frm:229-237). */
const OUT_TYPE: Partial<Record<SupplierType, string>> = {
  [SupplierType.SUPPLIER]: 'RETURN',
  [SupplierType.SITE]: 'TRANSFER',
  [SupplierType.RENTAL]: 'RENTAL',
};
/** Two decimals are equal when the difference is too small to matter. */
const isSame = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/** MON (Material Out Note) - port of MaterialOutForm.frm. Reduces stock (see MOVEMENTS_SQL). */
@Injectable()
export class MaterialOutService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly numbering: NumberingService,
    private readonly audit: AuditService,
    private readonly stock: StockService,
  ) {}

  /** One page of the list. Lines are not loaded, so the list stays fast. */
  async list(siteId: number, query: GetReceiptDto): Promise<PaginationResponse<MaterialOut>> {
    const listQuery = this.dataSource
      .getRepository(MaterialOut)
      .createQueryBuilder('m')
      .where('m.siteId = :siteId', { siteId });

    filterByDate(listQuery, 'm.date', query);
    if (query.q) {
      listQuery.andWhere(
        '(m.partyName ILIKE :q OR m.invoiceNo ILIKE :q OR m.challanNo ILIKE :q OR CAST(m.monNo AS text) = :exact)',
        { q: `%${query.q}%`, exact: query.q },
      );
    }

    listQuery.orderBy('m.monNo', 'DESC');
    return fetchPage(listQuery, query);
  }

  /** One MON with its lines. */
  async get(siteId: number, monNo: number) {
    const materialOut = await this.dataSource.getRepository(MaterialOut).findOne({
      where: { siteId, monNo },
      relations: { lines: true },
      order: { lines: { lineNo: 'ASC' } },
    });
    if (!materialOut) throw new NotFoundException(`MON ${monNo} not found`);
    return materialOut;
  }

  async create(user: AuthUser, dto: CreateMaterialOutDto) {
    return this.dataSource.transaction(async (manager) => {
      const mon = await this.build(manager, user, dto);
      mon.monNo = await this.numbering.next(manager, user.siteId, 'MATERIAL_OUT');
      mon.createdBy = user.username;
      const warnings = await this.stockWarnings(manager, user.siteId, mon.lines, []);
      const saved = await manager.getRepository(MaterialOut).save(mon);
      await this.audit.log(manager, user, 'material_out', saved.id, 'CREATE', null, {
        monNo: saved.monNo,
      });
      return { ...saved, warnings };
    });
  }

  async update(user: AuthUser, monNo: number, dto: CreateMaterialOutDto) {
    return this.dataSource.transaction(async (manager) => {
      const existing = await this.loadForUpdate(manager, user.siteId, monNo);
      const before = auditSnapshot(existing);
      const next = await this.build(manager, user, dto, existing);

      if (user.role === UserRole.USER) {
        const locked = lockedMonChanges(existing, next, dto);
        if (locked.length) {
          throw new ForbiddenException(
            `Only an admin can change this on a saved MON: ${locked.join(', ')}`,
          );
        }
      }

      const warnings = await this.stockWarnings(manager, user.siteId, next.lines, existing.lines);
      await manager.getRepository(MaterialOutLine).delete({ materialOutId: existing.id });
      const merged = manager
        .getRepository(MaterialOut)
        .merge(existing, { ...next, id: existing.id, monNo });
      merged.lines = next.lines;
      const saved = await manager.getRepository(MaterialOut).save(merged);
      await this.audit.log(manager, user, 'material_out', saved.id, 'UPDATE', before, { ...dto });
      return { ...saved, warnings };
    });
  }

  /**
   * Loads a MON and locks it, so two people saving the same MON are handled one after the other.
   */
  private async loadForUpdate(manager: EntityManager, siteId: number, monNo: number) {
    const repository = manager.getRepository(MaterialOut);
    await repository.findOne({ where: { siteId, monNo }, lock: { mode: 'pessimistic_write' } });

    const existing = await repository.findOne({
      where: { siteId, monNo },
      relations: { lines: true },
    });
    if (!existing) throw new NotFoundException(`MON ${monNo} not found`);
    return existing;
  }

  /** Same as issues (docs/PROGRESS.md, D3): sending out more than the stock is allowed, with a warning. */
  private async stockWarnings(
    manager: EntityManager,
    siteId: number,
    lines: MaterialOutLine[],
    savedLines: MaterialOutLine[],
  ) {
    const available = await this.stock.availableStock(
      manager,
      siteId,
      lines.map((line) => line.itemCode),
      savedLines.map((line) => ({ itemCode: line.itemCode, qty: line.stockQty })),
    );
    const shortages = stockShortages(
      lines.map((line) => ({ itemCode: line.itemCode, qtyIssued: line.stockQty })),
      available,
    );
    return shortages.map(
      ({ itemCode, qty, available }) =>
        `${itemCode}: sending out ${qty} but only ${available} in stock`,
    );
  }

  /**
   * Turns what the user typed (dto) into a checked and calculated MON. Used by create and update.
   * When editing (`existing` is given), values the user did not change stay as they were saved.
   */
  private async build(
    manager: EntityManager,
    user: AuthUser,
    dto: CreateMaterialOutDto,
    existing?: MaterialOut,
  ): Promise<MaterialOut> {
    const site = await manager.getRepository(Site).findOneByOrFail({ id: user.siteId });

    // Step 1: party (who the material goes to)
    const partyName = norm(dto.partyName);
    const party = await manager.getRepository(Supplier).findOneBy({ name: partyName });
    const isSameParty = existing?.partyName === partyName;
    if (!party && !isSameParty) {
      throw new BadRequestException(
        'Select the party from the list. New suppliers and sites are added by an admin.',
      );
    }
    const typedGstin = normOrNull(dto.partyGstin);
    const isSameGstin = isSameParty && typedGstin === existing!.partyGstin;
    const partyGstin = isSameGstin ? typedGstin : (typedGstin ?? party?.gstin ?? null);

    // Step 2: invoice and challan
    const invoiceNo = norm(dto.invoiceNo);
    const challanNo = norm(dto.challanNo);
    if (!invoiceNo) throw new BadRequestException('Enter the invoice number');
    if (!challanNo) throw new BadRequestException('Enter the challan number');

    const isSameBill =
      isSameParty && invoiceNo === existing!.invoiceNo && challanNo === existing!.challanNo;
    if (!isSameBill) {
      await this.refuseDuplicate(
        manager,
        { siteId: site.id, partyName, invoiceNo, challanNo },
        existing?.id,
      );
    }

    // Step 3: item lines
    const savedLines = matchSavedLines(existing?.lines ?? [], dto.lines, 'MON');
    refuseRepeatedItemsAtSameRate(dto.lines, existing?.lines);
    const items = await resolveItems(
      manager,
      dto.lines.map((line) => norm(line.itemCode)),
    );
    const gstType = isSameGstin
      ? (existing!.gstType as GstType)
      : decideGstType(partyGstin, site.stateCode);

    const results = dto.lines.map((line, index) => {
      const item = items.get(norm(line.itemCode))!;
      const savedLine = line.id !== undefined ? savedLines.get(line.id) : undefined;
      const canKeepAmounts = gstType === existing?.gstType;
      return this.buildLine(manager, line, index + 1, item, gstType, savedLine, canKeepAmounts);
    });
    const lines = results.map((result) => result.line);

    // Step 4: totals
    const isTotalUnchanged =
      !!existing &&
      results.every((result) => result.isKept) &&
      lines.length === existing.lines.length;
    const totalAmount = isTotalUnchanged
      ? existing!.totalAmount
      : round2(lines.reduce((sum, line) => sum + line.lineTotal, 0));

    const grossWeight = dto.grossWeight ?? 0;
    const tareWeight = dto.tareWeight ?? 0; // weight of the empty vehicle
    const areWeightsUnchanged =
      !!existing &&
      isSame(grossWeight, existing.grossWeight) &&
      isSame(tareWeight, existing.tareWeight);
    const netWeight = areWeightsUnchanged
      ? existing!.netWeight
      : Math.max(0, grossWeight - tareWeight);

    return manager.getRepository(MaterialOut).create({
      siteId: site.id,
      date: dto.date,
      outType: isSameParty ? existing!.outType : (OUT_TYPE[party!.type] ?? 'NOT KNOWN'),
      gatePassNo: normOrNull(dto.gatePassNo),

      partyName,
      partyGstin,
      gstType,

      invoiceNo,
      invoiceDate: dto.invoiceDate ?? null,
      challanNo,
      challanDate: dto.challanDate ?? null,

      transportationMode: normOrNull(dto.transportationMode),
      transporterName: normOrNull(dto.transporterName),
      transporterGstin: normOrNull(dto.transporterGstin),
      lrGrNo: normOrNull(dto.lrGrNo),
      lrGrDate: dto.lrGrDate ?? null,
      vehicleNo: dto.vehicleNo ? cleanVehicleNo(dto.vehicleNo) : null,
      ewayBillNo: normOrNull(dto.ewayBillNo),

      weighSlipNo: normOrNull(dto.weighSlipNo),
      operatorName: normOrNull(dto.operatorName),
      grossWeight,
      tareWeight,
      netWeight,

      remarks: dto.remarks?.trim() || null,
      totalAmount,
      lines,
    });
  }

  /**
   * Same party + invoice no + challan no at this site is refused (IsDuplicateMON,
   * MaterialOutForm.frm:1484).
   */
  private async refuseDuplicate(
    manager: EntityManager,
    bill: { siteId: number; partyName: string; invoiceNo: string; challanNo: string },
    ownId?: number,
  ) {
    const duplicate = await manager.getRepository(MaterialOut).findOneBy(bill);
    if (duplicate && duplicate.id !== ownId) {
      throw new ConflictException(
        `Duplicate MON: this party, invoice and challan are already on MON ${duplicate.monNo}`,
      );
    }
  }

  /**
   * One item line. `isKept` is true when quantity, rate and GST are unchanged, so the saved
   * amounts stay.
   */
  private buildLine(
    manager: EntityManager,
    line: MaterialOutLineDto,
    lineNo: number,
    item: Item,
    gstType: GstType,
    savedLine: MaterialOutLine | undefined,
    canKeepAmounts: boolean,
  ): { line: MaterialOutLine; isKept: boolean } {
    const repository = manager.getRepository(MaterialOutLine);

    // If the line still has the same item, it keeps the unit and description it was saved with.
    const oldLine = savedLine?.itemCode === item.code ? savedLine : undefined;
    const oldGstRate = oldLine ? oldLine.cgstRate + oldLine.sgstRate + oldLine.igstRate : undefined;

    const make = normOrNull(line.make);
    const size = normOrNull(line.size);
    const hsnCode = normOrNull(line.hsnCode) ?? (oldLine ? null : item.hsnCode);
    const discountPct = line.discountPct ?? 0;
    const gstRatePct = line.gstRatePct ?? oldGstRate ?? item.gstRate;

    if (
      oldLine &&
      canKeepAmounts &&
      isSame(line.qty, oldLine.qty) &&
      isSame(line.rate, oldLine.rate) &&
      isSame(discountPct, oldLine.discountPct) &&
      isSame(gstRatePct, oldGstRate!)
    ) {
      // Copy everything except the fields that belong to the old database row.
      const { id, createdAt, updatedAt, materialOutId, materialOut, ...savedValues } = oldLine;
      const keptLine = repository.create({ ...savedValues, make, size, hsnCode, lineNo });
      return { line: keptLine, isKept: true };
    }

    if (line.qty <= 0) throw new BadRequestException(`Line ${lineNo}: enter the quantity`);
    if (line.rate <= 0) throw new BadRequestException(`Line ${lineNo}: enter the rate`);

    const amounts = calcLine({
      invoiceQty: line.qty,
      acceptedQty: line.qty,
      rate: line.rate,
      discountPct,
      gstRatePct,
      gstType,
    });
    const newLine = repository.create({
      lineNo,
      itemId: item.id,
      itemCode: item.code,
      itemDescription: oldLine?.itemDescription ?? item.description,
      hsnCode,
      make,
      size,
      unit: oldLine?.unit ?? item.unit,
      materialHead: oldLine ? oldLine.materialHead : item.materialHead,
      qty: line.qty,
      stockQty: toStockQty(line.qty, item.conversion1, item.conversion2),
      rate: line.rate,
      discountPct,
      amount: amounts.amount,
      cgstRate: amounts.cgstRate,
      cgstAmount: amounts.cgstAmount,
      sgstRate: amounts.sgstRate,
      sgstAmount: amounts.sgstAmount,
      igstRate: amounts.igstRate,
      igstAmount: amounts.igstAmount,
      lineTotal: amounts.lineTotal,
    });
    return { line: newLine, isKept: false };
  }
}
