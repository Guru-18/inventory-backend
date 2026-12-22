import * as bcrypt from 'bcryptjs';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { Site } from '../site/entity/site.entity';
import { UserRole } from '../utils/common/enum/user-role.enum';
import { User } from '../user/entity/user.entity';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Site) private readonly sites: Repository<Site>,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
    private readonly dataSource: DataSource,
  ) {}

  /** Port of loginform.frm cmdlogin_Click. */
  async login(dto: LoginDto) {
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .leftJoinAndSelect('u.site', 'site')
      .where('LOWER(u.username) = LOWER(:username)', { username: dto.username.trim() })
      .getOne();
    if (!user || !user.isActive || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid username or password');
    }
    if (user.validUpto && new Date(user.validUpto) < new Date(new Date().toDateString())) {
      throw new ForbiddenException('Your account validity has expired. Contact the administrator.');
    }
    const site = await this.sites.findOne({ where: { id: dto.siteId, isActive: true } });
    if (!site) throw new ForbiddenException('Select a valid site');

    // USER may only log in to their own site; PURCHASER / VIEWER / ADMIN may pick any site.
    if (user.role === UserRole.USER && user.siteId !== site.id) {
      throw new ForbiddenException('You are not authorised for this site');
    }

    const payload: AuthUser = {
      userId: user.id,
      username: user.username,
      role: user.role,
      siteId: site.id,
      siteName: site.name,
    };
    await this.users.update(user.id, { lastLoginAt: new Date() });
    await this.audit.log(this.dataSource.manager, payload, 'user', user.id, 'LOGIN');
    return { accessToken: await this.jwt.signAsync(payload), user: payload };
  }

  async changePassword(user: AuthUser, dto: ChangePasswordDto) {
    const row = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.id = :id', { id: user.userId })
      .getOneOrFail();
    if (!(await bcrypt.compare(dto.currentPassword, row.passwordHash))) {
      throw new BadRequestException('The current password is wrong');
    }
    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException('Choose a password different from the current one');
    }
    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(User).update(user.userId, { passwordHash });
      await this.audit.log(manager, user, 'user', user.userId, 'UPDATE', null, {
        password: '(changed by the user)',
      });
    });
    return { ok: true };
  }

  async activeSites() {
    return this.sites.find({
      where: { isActive: true },
      order: { name: 'ASC' },
      select: ['id', 'name'],
    });
  }
}
