import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { DataSource, Repository } from 'typeorm';
import { AuditService } from '../../common/audit.service';
import { AuthUser } from '../../common/auth/roles.decorator';
import { Site } from '../sites/site.entity';
import { Role, User } from '../users/user.entity';
import { LoginDto } from './auth.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Site) private readonly sites: Repository<Site>,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
    private readonly ds: DataSource,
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
    if (user.role === Role.USER && user.siteId !== site.id) {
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
    await this.audit.log(this.ds.manager, payload, 'user', user.id, 'LOGIN');
    return { accessToken: await this.jwt.signAsync(payload), user: payload };
  }

  async activeSites() {
    return this.sites.find({ where: { isActive: true }, order: { name: 'ASC' }, select: ['id', 'name'] });
  }
}
