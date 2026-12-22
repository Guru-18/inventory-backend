import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { AuditService } from '../../common/audit.service';
import { AuthUser } from '../../common/auth/roles.decorator';
import { CreateUserDto, UpdateUserDto } from './users.dto';
import { Role, User } from './user.entity';

const NEEDS_SITE = 'A USER must be assigned to a site';

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly repo: Repository<User>, private readonly audit: AuditService) {}

  list() {
    return this.repo.find({ order: { username: 'ASC' } });
  }

  async create(by: AuthUser, dto: CreateUserDto) {
    const username = dto.username.trim();
    if (dto.role === Role.USER && !dto.siteId) throw new BadRequestException(NEEDS_SITE);
    // Login ignores upper / lower case, so the names must differ in more than that.
    const exists = await this.repo.createQueryBuilder('u').where('LOWER(u.username) = LOWER(:username)', { username }).getExists();
    if (exists) throw new ConflictException('Username already exists');
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const id = await this.repo.manager.transaction(async (em) => {
      const saved = await em.getRepository(User).save(this.repo.create({
        username, passwordHash, role: dto.role, siteId: dto.siteId ?? null, validUpto: dto.validUpto ?? null,
      }));
      await this.audit.log(em, by, 'user', saved.id, 'CREATE', null, { ...dto, password: undefined });
      return saved.id;
    });
    return this.repo.findOneByOrFail({ id });
  }

  async update(by: AuthUser, id: number, dto: UpdateUserDto) {
    const user = await this.repo.findOneBy({ id });
    if (!user) throw new NotFoundException('User not found');
    if (id === by.userId && (dto.isActive === false || (dto.role && dto.role !== user.role))) {
      throw new BadRequestException('You cannot deactivate yourself or change your own role');
    }
    const patch: Partial<User> = {};
    if (dto.password) patch.passwordHash = await bcrypt.hash(dto.password, 10);
    if (dto.role !== undefined) patch.role = dto.role;
    if (dto.siteId !== undefined) patch.siteId = dto.siteId;
    if (dto.validUpto !== undefined) patch.validUpto = dto.validUpto;
    if (dto.isActive !== undefined) patch.isActive = dto.isActive;
    if ((patch.role ?? user.role) === Role.USER && !(patch.siteId === undefined ? user.siteId : patch.siteId)) throw new BadRequestException(NEEDS_SITE);
    if (Object.keys(patch).length) {
      await this.repo.manager.transaction(async (em) => {
        await em.getRepository(User).update(id, patch);
        const { site: _s, ...before } = user;
        await this.audit.log(em, by, 'user', id, 'UPDATE', before, { ...dto, password: dto.password ? '(changed)' : undefined });
      });
    }
    return this.repo.findOneByOrFail({ id });
  }
}
