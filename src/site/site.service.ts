import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { isValidGstin } from '../utils/calc/receipt-calc';
import { norm, normOrNull } from '../utils/helpers/text';
import { Site } from './entity/site.entity';
import { SiteDto } from './dto/site.dto';

@Injectable()
export class SiteService {
  constructor(
    @InjectRepository(Site) private readonly repo: Repository<Site>,
    private readonly audit: AuditService,
  ) {}

  list() {
    return this.repo.find({ order: { name: 'ASC' } });
  }

  async get(id: number) {
    const site = await this.repo.findOneBy({ id });
    if (!site) throw new NotFoundException('Site not found');
    return site;
  }

  async save(user: AuthUser, dto: SiteDto, id?: number) {
    const before = id ? await this.get(id) : null;
    const name = norm(dto.name);
    const gstin = normOrNull(dto.gstin);
    if (gstin && !isValidGstin(gstin)) throw new BadRequestException('Invalid GSTIN');
    if (gstin && dto.stateCode && gstin.slice(0, 2) !== dto.stateCode) {
      throw new BadRequestException('The GSTIN and the state code are of different states');
    }
    if (await this.repo.exist({ where: { name, id: Not(id ?? 0) } })) {
      throw new ConflictException('A site with this name already exists');
    }
    if (id === user.siteId && dto.isActive === false) {
      throw new BadRequestException(
        'You are logged in to this site. Log in to another site to make it inactive.',
      );
    }
    return this.repo.manager.transaction(async (manager) => {
      const saved = await manager.getRepository(Site).save(
        this.repo.create({
          ...(before ?? {}),
          name,
          gstin,
          state: dto.state?.trim() || null,
          stateCode: dto.stateCode ?? null,
          contactPerson: normOrNull(dto.contactPerson),
          contactNo: dto.contactNo?.trim() || null,
          address: dto.address?.trim() || null,
          billingAddress: dto.billingAddress?.trim() || null,
          isActive: dto.isActive ?? true,
        }),
      );
      await this.audit.log(manager, user, 'site', saved.id, before ? 'UPDATE' : 'CREATE', before, {
        ...dto,
      });
      return saved;
    });
  }
}
