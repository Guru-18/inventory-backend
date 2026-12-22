import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { InjectRepository } from '@nestjs/typeorm';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Repository } from 'typeorm';
import { AuthUser } from '../../common/auth/roles.decorator';
import { Role, User } from '../users/user.entity';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  /**
   * A deactivated user, or one whose role or site was changed, must log in again at once and not
   * when the token expires.
   */
  async validate(payload: AuthUser): Promise<AuthUser> {
    const user = await this.users.findOne({
      where: { id: payload.userId },
      loadEagerRelations: false,
    });
    if (
      !user?.isActive ||
      user.role !== payload.role ||
      (user.role === Role.USER && user.siteId !== payload.siteId)
    ) {
      throw new UnauthorizedException('Please log in again');
    }
    return {
      userId: payload.userId,
      username: payload.username,
      role: payload.role,
      siteId: payload.siteId,
      siteName: payload.siteName,
    };
  }
}
