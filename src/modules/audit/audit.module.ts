import { Controller, Get, Module, NotFoundException, Param, ParseIntPipe, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString } from 'class-validator';
import { DataSource } from 'typeorm';
import { ADMIN_ONLY } from '../../common/auth/roles';
import { Roles } from '../../common/auth/roles.decorator';
import { ReceiptListQuery } from '../receipts/receipts.dto';
import { AuditLog } from './audit.entity';

class AuditQuery extends ReceiptListQuery {
  @IsOptional() @IsString() entity?: string;
  @IsOptional() @IsString() action?: string;
  @IsOptional() @Type(() => Number) @IsInt() siteId?: number;
}

/** Change log viewer (replaces the hidden [Log] sheet). q searches the user name and the saved values. */
@Controller('audit')
@Roles(...ADMIN_ONLY)
export class AuditController {
  constructor(private readonly ds: DataSource) {}

  @Get() async list(@Query() q: AuditQuery) {
    const page = q.page ?? 1, pageSize = q.pageSize ?? 50;
    const qb = this.ds.getRepository(AuditLog).createQueryBuilder('a')
      .select(['a.id', 'a.at', 'a.username', 'a.siteId', 'a.entity', 'a.entityId', 'a.action']).where('TRUE');
    if (q.entity) qb.andWhere('a.entity = :entity', { entity: q.entity });
    if (q.action) qb.andWhere('a.action = :action', { action: q.action });
    if (q.siteId) qb.andWhere('a.siteId = :siteId', { siteId: q.siteId });
    if (q.from) qb.andWhere(`(a.at AT TIME ZONE 'Asia/Kolkata')::date >= :from`, { from: q.from });
    if (q.to) qb.andWhere(`(a.at AT TIME ZONE 'Asia/Kolkata')::date <= :to`, { to: q.to });
    if (q.q) qb.andWhere('(a.username ILIKE :q OR a.after::text ILIKE :q OR a.before::text ILIKE :q)', { q: `%${q.q}%` });
    const [items, total] = await qb.orderBy('a.id', 'DESC').skip((page - 1) * pageSize).take(pageSize).getManyAndCount();
    return { items, total, page, pageSize };
  }

  @Get(':id') async get(@Param('id', ParseIntPipe) id: number) {
    const row = await this.ds.getRepository(AuditLog).findOneBy({ id });
    if (!row) throw new NotFoundException('Log entry not found');
    return row;
  }
}

@Module({ controllers: [AuditController] })
export class AuditModule {}
