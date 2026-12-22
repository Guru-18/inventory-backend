import * as bcrypt from 'bcryptjs';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserRole } from '../utils/common/enum/user-role.enum';
import { User } from './entity/user.entity';

const NEEDS_SITE = 'A USER must be assigned to a site';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User) private readonly repo: Repository<User>,
    private readonly audit: AuditService,
  ) {}

  list() {
    return this.repo.find({ order: { username: 'ASC' } });
  }

  async create(currentUser: AuthUser, dto: CreateUserDto) {
    const username = dto.username.trim();
    if (dto.role === UserRole.USER && !dto.siteId) throw new BadRequestException(NEEDS_SITE);
    // Login ignores upper / lower case, so the names must differ in more than that.
    const exists = await this.repo
      .createQueryBuilder('u')
      .where('LOWER(u.username) = LOWER(:username)', { username })
      .getExists();
    if (exists) throw new ConflictException('Username already exists');
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const id = await this.repo.manager.transaction(async (manager) => {
      const saved = await manager.getRepository(User).save(
        this.repo.create({
          username,
          passwordHash,
          role: dto.role,
          siteId: dto.siteId ?? null,
          validUpto: dto.validUpto ?? null,
        }),
      );
      await this.audit.log(manager, currentUser, 'user', saved.id, 'CREATE', null, {
        ...dto,
        password: undefined,
      });
      return saved.id;
    });
    return this.repo.findOneByOrFail({ id });
  }

  async update(currentUser: AuthUser, id: number, dto: UpdateUserDto) {
    const user = await this.repo.findOneBy({ id });
    if (!user) throw new NotFoundException('User not found');
    const isOwnAccount = id === currentUser.userId;
    const isDeactivated = dto.isActive === false;
    const isRoleChanged = !!dto.role && dto.role !== user.role;
    if (isOwnAccount && (isDeactivated || isRoleChanged)) {
      throw new BadRequestException('You cannot deactivate yourself or change your own role');
    }

    // Only the fields that were sent are changed.
    const patch: Partial<User> = {};
    if (dto.password) patch.passwordHash = await bcrypt.hash(dto.password, 10);
    if (dto.role !== undefined) patch.role = dto.role;
    if (dto.siteId !== undefined) patch.siteId = dto.siteId;
    if (dto.validUpto !== undefined) patch.validUpto = dto.validUpto;
    if (dto.isActive !== undefined) patch.isActive = dto.isActive;

    const newRole = patch.role ?? user.role;
    const newSiteId = patch.siteId === undefined ? user.siteId : patch.siteId;
    if (newRole === UserRole.USER && !newSiteId) throw new BadRequestException(NEEDS_SITE);

    if (Object.keys(patch).length) {
      await this.repo.manager.transaction(async (manager) => {
        await manager.getRepository(User).update(id, patch);
        const { site, ...before } = user;
        await this.audit.log(manager, currentUser, 'user', id, 'UPDATE', before, {
          ...dto,
          password: dto.password ? '(changed)' : undefined,
        });
      });
    }
    return this.repo.findOneByOrFail({ id });
  }
}
