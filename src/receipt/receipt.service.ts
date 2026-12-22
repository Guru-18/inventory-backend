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
import {
  calcLine,
  cleanVehicleNo,
  decideGstType,
  GstType,
  sameLineInputs,
  toStockQty,
} from '../utils/calc/receipt-calc';
import { matchSavedLines, refuseRepeatedItemsAtSameRate } from '../utils/helpers/document-lines';
import { resolveItems } from '../utils/helpers/item-resolver';
import { NumberingService } from '../numbering/numbering.service';
import { fetchPage, filterByDate } from '../utils/helpers/pagination';
import { PaginationResponse } from '../utils/common/interfaces/pagination.interface';
import { norm, normOrNull } from '../utils/helpers/text';
import { Item } from '../item/entity/item.entity';
import { Site } from '../site/entity/site.entity';
import { Supplier } from '../supplier/entity/supplier.entity';
import { SupplierType } from '../utils/common/enum/supplier-type.enum';
import { UserRole } from '../utils/common/enum/user-role.enum';
import { lockedMrnChanges } from './receipt-edit-rules';
import { Receipt } from './entity/receipt.entity';
import { ReceiptLine } from './entity/receipt-line.entity';
import { CreateReceiptDto } from './dto/create-receipt.dto';
import { ReceiptLineDto } from './dto/receipt-line.dto';
import { GetReceiptDto } from './dto/get-receipt.dto';

/** The kind of supplier decides the kind of receipt. */
const RECEIPT_TYPE: Record<SupplierType, string> = {
  [SupplierType.SUPPLIER]: 'PURCHASE',
  [SupplierType.CASH]: 'PURCHASE',
  [SupplierType.SITE]: 'TRANSFER',
  [SupplierType.RENTAL]: 'RENTAL',
};

/** Who the material came from, and what is different from the saved MRN (when editing). */
interface SupplierDetails {
  /** null: a name that is not in the supplier master */
  supplier: Supplier | null;
  supplierName: string;
  supplierGstin: string | null;
  isSameSupplier: boolean;
  isSameGstin: boolean;
}

/** MRN (material receipt note). Port of ReceiptForm.frm (New MRN / Edit MRN / View MRN). */
@Injectable()
export class ReceiptService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly numbering: NumberingService,
    private readonly audit: AuditService,
  ) {}

  // ---------- Reading ----------

  /** One page of the MRN list. Lines are not loaded, so the list stays fast. */
  async list(siteId: number, query: GetReceiptDto): Promise<PaginationResponse<Receipt>> {
    const listQuery = this.dataSource
      .getRepository(Receipt)
      .createQueryBuilder('r')
      .where('r.siteId = :siteId', { siteId });

    filterByDate(listQuery, 'r.date', query);
    if (query.q) {
      listQuery.andWhere(
        `(r.supplierName ILIKE :q OR r.invoiceNo ILIKE :q OR r.challanNo ILIKE :q
          OR CAST(r.rvNo AS text) = :exact)`,
        { q: `%${query.q}%`, exact: query.q },
      );
    }

    listQuery.orderBy('r.rvNo', 'DESC');
    return fetchPage(listQuery, query);
  }

  /** One MRN with its lines. */
  async get(siteId: number, rvNo: number) {
    const receipt = await this.dataSource.getRepository(Receipt).findOne({
      where: { siteId, rvNo },
      relations: { lines: true },
      order: { lines: { lineNo: 'ASC' } },
    });
    if (!receipt) throw new NotFoundException(`MRN ${rvNo} not found`);
    return receipt;
  }

  // ---------- Saving ----------
  // Everything inside a transaction is saved together, or not at all.

  async create(user: AuthUser, dto: CreateReceiptDto) {
    return this.dataSource.transaction(async (manager) => {
      const receipt = await this.build(manager, user, dto);
      receipt.rvNo = await this.numbering.next(manager, user.siteId, 'RECEIPT');
      receipt.createdBy = user.username;

      const saved = await manager.getRepository(Receipt).save(receipt);
      await this.audit.log(manager, user, 'receipt', saved.id, 'CREATE', null, {
        rvNo: saved.rvNo,
      });
      return saved;
    });
  }

  async update(user: AuthUser, rvNo: number, dto: CreateReceiptDto) {
    return this.dataSource.transaction(async (manager) => {
      const existing = await this.loadForUpdate(manager, user.siteId, rvNo);
      const before = auditSnapshot(existing);
      const next = await this.build(manager, user, dto, existing);

      if (user.role === UserRole.USER) {
        const locked = lockedMrnChanges(existing, next, dto);
        if (locked.length) {
          throw new ForbiddenException(
            `Only an admin can change this on a saved MRN: ${locked.join(', ')}`,
          );
        }
      }

      // The old lines are replaced by the new ones, so lines get new ids on every save.
      // matchSavedLines() in build() uses that to detect an edit made from an outdated screen.
      await manager.getRepository(ReceiptLine).delete({ receiptId: existing.id });
      const merged = manager.getRepository(Receipt).merge(existing, {
        ...next,
        id: existing.id,
        rvNo,
        updatedBy: user.username,
      });
      merged.lines = next.lines;

      const saved = await manager.getRepository(Receipt).save(merged);
      await this.audit.log(manager, user, 'receipt', saved.id, 'UPDATE', before, { ...dto });
      return saved;
    });
  }

  async remove(user: AuthUser, rvNo: number) {
    return this.dataSource.transaction(async (manager) => {
      const existing = await manager.getRepository(Receipt).findOne({
        where: { siteId: user.siteId, rvNo },
        relations: { lines: true },
      });
      if (!existing) throw new NotFoundException();

      await manager.getRepository(Receipt).delete(existing.id);
      await this.audit.log(manager, user, 'receipt', existing.id, 'DELETE', existing, null);
      return { ok: true };
    });
  }

  /**
   * Loads an MRN and locks it, so two people saving the same MRN are handled one after the other.
   */
  private async loadForUpdate(manager: EntityManager, siteId: number, rvNo: number) {
    const repository = manager.getRepository(Receipt);
    await repository.findOne({ where: { siteId, rvNo }, lock: { mode: 'pessimistic_write' } });

    const existing = await repository.findOne({
      where: { siteId, rvNo },
      relations: { lines: true },
    });
    if (!existing) throw new NotFoundException(`MRN ${rvNo} not found`);
    return existing;
  }

  // ---------- Checking and calculating ----------

  /**
   * Turns what the user typed (dto) into a checked and calculated MRN. Used by create and update.
   * When editing (`existing` is given), anything the user did not change keeps its saved value:
   * amounts, GST type, receipt type, unit and description.
   */
  private async build(
    manager: EntityManager,
    user: AuthUser,
    dto: CreateReceiptDto,
    existing?: Receipt,
  ): Promise<Receipt> {
    const site = await manager.getRepository(Site).findOneByOrFail({ id: user.siteId });

    // Step 1: supplier
    const supplierDetails = await this.findSupplier(manager, dto, existing);
    const { supplier, supplierName, supplierGstin, isSameSupplier, isSameGstin } = supplierDetails;

    // Step 2: invoice and challan
    const invoiceNo = normOrNull(dto.invoiceNo);
    const challanNo = normOrNull(dto.challanNo);
    if (!invoiceNo && !challanNo) {
      throw new BadRequestException('Enter an invoice number or a challan number');
    }

    // Step 3: is this bill already entered? On edit, check only when the bill details changed.
    const isSameBill =
      isSameSupplier && invoiceNo === existing!.invoiceNo && challanNo === existing!.challanNo;
    if (!dto.allowDuplicate && !isSameBill) {
      await this.refuseDuplicate(
        manager,
        site.id,
        supplierName,
        invoiceNo,
        challanNo,
        existing?.id,
      );
    }

    // Step 4: item lines
    const savedLines = matchSavedLines(existing?.lines ?? [], dto.lines, 'MRN');
    refuseRepeatedItemsAtSameRate(dto.lines, existing?.lines);
    const items = await resolveItems(
      manager,
      dto.lines.map((line) => norm(line.itemCode)),
    );
    const gstType = isSameGstin
      ? (existing!.gstType as GstType)
      : decideGstType(supplierGstin, site.stateCode);

    const results = dto.lines.map((line, index) => {
      const item = items.get(norm(line.itemCode))!;
      const savedLine = line.id !== undefined ? savedLines.get(line.id) : undefined;
      const canKeepAmounts = gstType === existing?.gstType;
      return this.buildLine(manager, line, index + 1, item, gstType, savedLine, canKeepAmounts);
    });
    const lines = results.map((result) => result.line);

    // Step 5: totals
    const tcsAmount = dto.tcsAmount ?? 0; // TCS = tax collected at source
    const isTotalUnchanged =
      !!existing &&
      results.every((result) => result.isKept) &&
      lines.length === existing.lines.length &&
      tcsAmount === existing.tcsAmount;
    const sumOfLines = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    const grossAmount = isTotalUnchanged
      ? existing!.grossAmount
      : Math.round((sumOfLines + tcsAmount) * 100) / 100;

    const grossWeight = dto.grossWeight ?? 0;
    const tareWeight = dto.tareWeight ?? 0; // weight of the empty vehicle
    const moistureDeduction = dto.moistureDeduction ?? 0;

    let receiptType = 'NOT KNOWN';
    if (isSameSupplier) receiptType = existing!.receiptType;
    else if (supplier) receiptType = RECEIPT_TYPE[supplier.type];

    return manager.getRepository(Receipt).create({
      siteId: site.id,
      date: dto.date,
      receiptType,
      gateEntryNo: normOrNull(dto.gateEntryNo),
      poNo: normOrNull(dto.poNo),

      supplierId: supplier?.id ?? null,
      supplierName,
      supplierGstin,
      gstType,

      invoiceNo,
      invoiceDate: dto.invoiceDate ?? null,
      challanNo,
      challanDate: dto.challanDate ?? null,

      transportationMode: normOrNull(dto.transportationMode),
      vehicleNo: dto.vehicleNo ? cleanVehicleNo(dto.vehicleNo) : null,
      ewayBillNo: normOrNull(dto.ewayBillNo),

      weighSlipNo: normOrNull(dto.weighSlipNo),
      operatorName: normOrNull(dto.operatorName),
      vehicleInDate: dto.vehicleInDate ?? null,
      vehicleTimeIn: dto.vehicleTimeIn ?? null,
      tareWeightDate: dto.tareWeightDate ?? null,
      vehicleTimeOut: dto.vehicleTimeOut ?? null,
      grossWeight,
      tareWeight,
      moistureDeduction,
      netReceiptWeight: Math.max(0, grossWeight - tareWeight - moistureDeduction),

      remarks: dto.remarks?.trim() || null,
      tcsAmount,
      grossAmount,
      lines,
    });
  }

  /** Finds the supplier by id or by name, and compares it with the saved MRN. */
  private async findSupplier(
    manager: EntityManager,
    dto: CreateReceiptDto,
    existing?: Receipt,
  ): Promise<SupplierDetails> {
    const suppliers = manager.getRepository(Supplier);
    let supplier: Supplier | null = null;
    if (dto.supplierId) {
      supplier = await suppliers.findOneBy({ id: dto.supplierId });
    } else if (dto.supplierName) {
      supplier = await suppliers.findOneBy({ name: norm(dto.supplierName) });
    }
    if (!supplier && !dto.supplierName) throw new BadRequestException('Select a supplier');

    let isSameSupplier = false;
    if (existing) {
      isSameSupplier = existing.supplierId
        ? supplier?.id === existing.supplierId
        : norm(dto.supplierName) === existing.supplierName;
    }
    const typedGstin = normOrNull(dto.supplierGstin);
    const isSameGstin = isSameSupplier && typedGstin === existing!.supplierGstin;

    return {
      supplier,
      supplierName: isSameSupplier
        ? existing!.supplierName
        : (supplier?.name ?? norm(dto.supplierName)),
      supplierGstin: isSameGstin
        ? existing!.supplierGstin
        : (typedGstin ?? supplier?.gstin ?? null),
      isSameSupplier,
      isSameGstin,
    };
  }

  /**
   * Same supplier + invoice no + challan no at this site (IsDuplicateMRN in the VBA).
   * The screen shows the existing MRN and may send the form again with allowDuplicate.
   */
  private async refuseDuplicate(
    manager: EntityManager,
    siteId: number,
    supplierName: string,
    invoiceNo: string | null,
    challanNo: string | null,
    ownId?: number,
  ) {
    const duplicateQuery = manager
      .getRepository(Receipt)
      .createQueryBuilder('r')
      .where('r.siteId = :siteId AND r.supplierName = :supplierName', { siteId, supplierName })
      // COALESCE turns NULL into '', because in SQL NULL = NULL is not true.
      .andWhere(`COALESCE(r.invoiceNo, '') = :invoiceNo`, { invoiceNo: invoiceNo ?? '' })
      .andWhere(`COALESCE(r.challanNo, '') = :challanNo`, { challanNo: challanNo ?? '' });
    if (ownId) duplicateQuery.andWhere('r.id <> :ownId', { ownId });

    const duplicate = await duplicateQuery.getOne();
    if (!duplicate) return;

    throw new ConflictException({
      message: 'Duplicate MRN: this supplier invoice/challan is already entered',
      duplicate: {
        rvNo: duplicate.rvNo,
        date: duplicate.date,
        supplierName: duplicate.supplierName,
        invoiceNo: duplicate.invoiceNo,
        challanNo: duplicate.challanNo,
        grossAmount: duplicate.grossAmount,
      },
    });
  }

  /**
   * One item line. `isKept` is true when nothing that drives the amount was changed;
   * the line then keeps its saved amounts (see sameLineInputs for the reason).
   */
  private buildLine(
    manager: EntityManager,
    line: ReceiptLineDto,
    lineNo: number,
    item: Item,
    gstType: GstType,
    savedLine: ReceiptLine | undefined,
    canKeepAmounts: boolean,
  ): { line: ReceiptLine; isKept: boolean } {
    const repository = manager.getRepository(ReceiptLine);
    const make = normOrNull(line.make);
    const size = normOrNull(line.size);
    const tolerancePct = line.tolerancePct ?? 0;
    const discountPct = line.discountPct ?? 0;

    // If the line still has the same item, it keeps the unit and description it was billed with.
    const oldLine = savedLine?.itemCode === item.code ? savedLine : undefined;
    const oldGstRate = oldLine ? oldLine.cgstRate + oldLine.sgstRate + oldLine.igstRate : undefined;

    const inputs = {
      itemCode: item.code,
      invoiceQty: line.invoiceQty,
      acceptedQty: line.acceptedQty,
      tolerancePct,
      rate: line.rate,
      discountPct,
      gstRatePct: line.gstRatePct ?? oldGstRate ?? item.gstRate,
    };

    if (
      oldLine &&
      canKeepAmounts &&
      sameLineInputs(inputs, { ...oldLine, gstRatePct: oldGstRate! })
    ) {
      // Copy everything except the fields that belong to the old database row.
      const { id, createdAt, updatedAt, receiptId, receipt, ...savedValues } = oldLine;
      const keptLine = repository.create({
        ...savedValues,
        make,
        size,
        lineNo,
        hsnCode: normOrNull(line.hsnCode),
      });
      return { line: keptLine, isKept: true };
    }

    const highestAllowedQty = line.invoiceQty * (1 + tolerancePct / 100);
    if (line.acceptedQty > highestAllowedQty && line.invoiceQty > 0) {
      throw new BadRequestException(`Line ${lineNo}: accepted qty is more than invoice qty`);
    }

    const amounts = calcLine({ ...inputs, gstType });
    const newLine = repository.create({
      lineNo,
      itemId: item.id,
      itemCode: item.code,
      itemDescription: oldLine?.itemDescription ?? item.description,
      hsnCode: normOrNull(line.hsnCode) ?? (oldLine ? null : item.hsnCode),
      make,
      size,
      unit: oldLine?.unit ?? item.unit,
      materialHead: oldLine ? oldLine.materialHead : item.materialHead,
      invoiceQty: line.invoiceQty,
      acceptedQty: line.acceptedQty,
      stockQty: toStockQty(line.acceptedQty, item.conversion1, item.conversion2),
      tolerancePct,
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
