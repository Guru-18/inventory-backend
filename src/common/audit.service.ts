import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { AuditLog } from '../modules/audit/audit.entity';
import { AuthUser } from './auth/roles.decorator';

/**
 * Plain copy of a record for the audit log. Take it BEFORE changing the entity (repository.merge()
 * edits it in place).
 */
export const auditSnapshot = <T>(record: T): T => JSON.parse(JSON.stringify(record));

@Injectable()
export class AuditService {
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
}
