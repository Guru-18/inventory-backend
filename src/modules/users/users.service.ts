import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { CreateUserDto, UpdateUserDto } from './users.dto';
import { Role, User } from './user.entity';

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly repo: Repository<User>) {}

  list() {
    return this.repo.find({ order: { username: 'ASC' } });
  }

  async create(dto: CreateUserDto) {
    if (dto.role === Role.USER && !dto.siteId) throw new BadRequestException('A USER must be assigned to a site');
    const exists = await this.repo.exist({ where: { username: dto.username.trim() } });
    if (exists) throw new ConflictException('Username already exists');
    const user = this.repo.create({
      username: dto.username.trim(),
      passwordHash: await bcrypt.hash(dto.password, 10),
      role: dto.role,
      siteId: dto.siteId ?? null,
      validUpto: dto.validUpto ?? null,
    });
    const saved = await this.repo.save(user);
    return this.repo.findOneByOrFail({ id: saved.id });
  }

  async update(id: number, dto: UpdateUserDto) {
    const user = await this.repo.findOneBy({ id });
    if (!user) throw new NotFoundException();
    const patch: Partial<User> = {};
    if (dto.password) patch.passwordHash = await bcrypt.hash(dto.password, 10);
    if (dto.role !== undefined) patch.role = dto.role;
    if (dto.siteId !== undefined) patch.siteId = dto.siteId;
    if (dto.validUpto !== undefined) patch.validUpto = dto.validUpto;
    if (dto.isActive !== undefined) patch.isActive = dto.isActive;
    await this.repo.update(id, patch);
    return this.repo.findOneByOrFail({ id });
  }
}
