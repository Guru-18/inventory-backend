import { Controller, Get, NotFoundException, Param, ParseIntPipe, Query } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ADMIN_ONLY } from '../../common/auth/roles';
import { Roles } from '../../common/auth/roles.decorator';
import { fetchPage, filterByDate } from '../../common/pagination';
import { AuditQuery } from './audit.dto';
import { AuditLog } from './audit.entity';

/**
 * Change log viewer (replaces the hidden [Log] sheet). q searches the user name and the saved
 * values.
 */
@Controller('audit')
@Roles(...ADMIN_ONLY)
export class AuditController {
  constructor(private readonly dataSource: DataSource) {}

  @Get()
  async list(@Query() query: AuditQuery) {
    const listQuery = this.dataSource
      .getRepository(AuditLog)
      .createQueryBuilder('a')
      .select(['a.id', 'a.at', 'a.username', 'a.siteId', 'a.entity', 'a.entityId', 'a.action'])
      .where('TRUE');
    if (query.entity) listQuery.andWhere('a.entity = :entity', { entity: query.entity });
    if (query.action) listQuery.andWhere('a.action = :action', { action: query.action });
    if (query.siteId) listQuery.andWhere('a.siteId = :siteId', { siteId: query.siteId });
    // The log stores the time in UTC; the user filters by the date in India.
    filterByDate(listQuery, `(a.at AT TIME ZONE 'Asia/Kolkata')::date`, query);
    if (query.q) {
      listQuery.andWhere(
        '(a.username ILIKE :q OR a.after::text ILIKE :q OR a.before::text ILIKE :q)',
        { q: `%${query.q}%` },
      );
    }

    listQuery.orderBy('a.id', 'DESC');
    return fetchPage(listQuery, query);
  }

  @Get(':id')
  async get(@Param('id', ParseIntPipe) id: number) {
    const row = await this.dataSource.getRepository(AuditLog).findOneBy({ id });
    if (!row) throw new NotFoundException('Log entry not found');
    return row;
  }
}
