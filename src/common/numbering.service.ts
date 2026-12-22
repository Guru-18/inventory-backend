import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';

export type DocType =
  'RECEIPT' | 'MATERIAL_OUT' | 'ISSUE' | 'ISSUE_RETURN' | 'INDENT' | 'PURCHASE_ORDER';

/**
 * Atomic per-site document numbers. The VBA used SELECT MAX(rv_no)+1 on a shared Excel file
 * (with a lock file, clsLock.cls) which can hand out duplicates; an UPSERT ... RETURNING is safe
 * under concurrency. Call inside the same transaction that saves the document.
 */
@Injectable()
export class NumberingService {
  async next(manager: EntityManager, siteId: number, docType: DocType): Promise<number> {
    const rows: { last_no: number }[] = await manager.query(
      `INSERT INTO document_counter (site_id, doc_type, last_no) VALUES ($1, $2, 1)
       ON CONFLICT (site_id, doc_type) DO UPDATE SET last_no = document_counter.last_no + 1
       RETURNING last_no`,
      [siteId, docType],
    );
    return rows[0].last_no;
  }

  /** Make sure the counter is at least `value` (used after importing legacy numbers). */
  async bumpTo(
    manager: EntityManager,
    siteId: number,
    docType: DocType,
    value: number,
  ): Promise<void> {
    await manager.query(
      `INSERT INTO document_counter (site_id, doc_type, last_no) VALUES ($1, $2, $3)
       ON CONFLICT (site_id, doc_type) DO UPDATE SET last_no = GREATEST(document_counter.last_no, EXCLUDED.last_no)`,
      [siteId, docType, value],
    );
  }
}
