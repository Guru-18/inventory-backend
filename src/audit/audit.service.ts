import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { fetchPage, filterByDate } from '../utils/helpers/pagination';
import { GetAuditDto } from './dto/get-audit.dto';
import { AuditLog } from './entity/audit-log.entity';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';

/**
 * Plain copy of a record for the audit log. Take it BEFORE changing the entity (repository.merge()
 * edits it in place).
 */
export const auditSnapshot = <T>(record: T): T => JSON.parse(JSON.stringify(record));

@Injectable()
export class AuditService {
  constructor(private readonly dataSource: DataSource) {}

  /** Writes one entry of the change log. Call it in the transaction that saves the change. */
  async log(
    manager: EntityManager,
    user: AuthUser | null,
    entity: string,
    entityId: number | null,
    action: string,
    before?: unknown,
    after?: unknown,
  ): Promise<void> {
    await manager.getRepository(AuditLog).insert({
      username: user?.username ?? null,
      siteId: user?.siteId ?? null,
      entity,
      entityId,
      action,
      before: (before ?? null) as object,
      after: (after ?? null) as object,
    });
  }

  async list(query: GetAuditDto) {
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

  async get(id: number) {
    const row = await this.dataSource.getRepository(AuditLog).findOneBy({ id });
    if (!row) throw new NotFoundException('Log entry not found');
    return row;
  }
}
