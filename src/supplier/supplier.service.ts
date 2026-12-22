import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Not, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { isValidGstin } from '../utils/calc/receipt-calc';
import { GetMasterDto } from '../utils/common/dto/get-master.dto';
import { PaginationResponse } from '../utils/common/interfaces/pagination.interface';
import { norm, normOrNull } from '../utils/helpers/text';
import { Supplier } from './entity/supplier.entity';
import { SupplierDto } from './dto/supplier.dto';

@Injectable()
export class SupplierService {
  constructor(
    @InjectRepository(Supplier) private readonly repo: Repository<Supplier>,
    private readonly audit: AuditService,
  ) {}

  async list(query: GetMasterDto): Promise<PaginationResponse<Supplier>> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 50;
    const activeFilter = query.active ? { isActive: true } : {};
    // A list of conditions means OR: the text may be in either field.
    const where = query.q
      ? [
          { name: ILike(`%${query.q}%`), ...activeFilter },
          { gstin: ILike(`%${query.q}%`), ...activeFilter },
        ]
      : activeFilter;
    const [items, total] = await this.repo.findAndCount({
      where,
      order: { name: 'ASC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total, page, pageSize };
  }

  async get(id: number) {
    const supplier = await this.repo.findOneBy({ id });
    if (!supplier) throw new NotFoundException('Supplier not found');
    return supplier;
  }

  /**
   * Port of FrmSupplier.frm: unique name, unique GSTIN, valid GSTIN format, state code from GSTIN.
   */
  async create(user: AuthUser, dto: SupplierDto) {
    const data = this.clean(dto);
    await this.checkUnique(data);
    return this.repo.manager.transaction(async (manager) => {
      const saved = await manager.getRepository(Supplier).save(this.repo.create(data));
      await this.audit.log(manager, user, 'supplier', saved.id, 'CREATE', null, { ...dto });
      return saved;
    });
  }

  async update(user: AuthUser, id: number, dto: SupplierDto) {
    const before = await this.get(id);
    const data = this.clean(dto, before.gstin);
    await this.checkUnique(
      {
        name: data.name === before.name ? undefined : data.name,
        gstin: data.gstin === before.gstin ? null : data.gstin,
      },
      id,
    );
    await this.repo.manager.transaction(async (manager) => {
      await manager.getRepository(Supplier).update(id, data);
      await this.audit.log(manager, user, 'supplier', id, 'UPDATE', before, { ...dto });
    });
    return this.get(id);
  }

  private async checkUnique({ name, gstin }: Partial<Supplier>, exceptId = 0) {
    const id = Not(exceptId);
    if (name && (await this.repo.exist({ where: { name, id } }))) {
      throw new ConflictException('Supplier name already exists');
    }
    if (gstin && gstin !== 'CASH' && (await this.repo.exist({ where: { gstin, id } }))) {
      throw new ConflictException('A supplier with this GSTIN already exists');
    }
  }

  /** An imported GSTIN with a wrong format may stay until someone changes it. */
  private clean(dto: Partial<SupplierDto>, savedGstin?: string | null): Partial<Supplier> {
    const data: Partial<Supplier> = { ...dto } as Partial<Supplier>;
    if (dto.name !== undefined) data.name = norm(dto.name);
    if (dto.gstin !== undefined) {
      const cleanGstin = norm(dto.gstin);
      if (cleanGstin && cleanGstin !== savedGstin && !isValidGstin(cleanGstin)) {
        throw new BadRequestException('Invalid GSTIN');
      }
      data.gstin = cleanGstin || null;
      data.stateCode = cleanGstin && cleanGstin !== 'CASH' ? cleanGstin.slice(0, 2) : null;
    }
    for (const key of ['state', 'contactPerson'] as const) {
      if (dto[key] !== undefined) data[key] = normOrNull(dto[key]);
    }
    for (const field of ['address', 'contactNo', 'mobileNo', 'email'] as const) {
      if (dto[field] !== undefined) data[field] = dto[field]?.trim() || null;
    }
    return data;
  }
}
