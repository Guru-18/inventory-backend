import { ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import { PaginationDto } from '../common/dto/pagination.dto';
import { PaginationResponse } from '../common/interfaces/pagination.interface';

/**
 * Runs a list query for the requested page only. The filters and the order are already on the
 * query.
 */
export async function fetchPage<T extends ObjectLiteral>(
  listQuery: SelectQueryBuilder<T>,
  query: PaginationDto,
): Promise<PaginationResponse<T>> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 50;
  const rowsToSkip = (page - 1) * pageSize;

  const [items, total] = await listQuery.skip(rowsToSkip).take(pageSize).getManyAndCount();
  return { items, total, page, pageSize };
}

/**
 * Adds the from / to date filter of a list. `dateColumn` is written as in the query, e.g.
 * 'r.date'.
 */
export function filterByDate<T extends ObjectLiteral>(
  listQuery: SelectQueryBuilder<T>,
  dateColumn: string,
  query: { from?: string; to?: string },
) {
  if (query.from) listQuery.andWhere(`${dateColumn} >= :from`, { from: query.from });
  if (query.to) listQuery.andWhere(`${dateColumn} <= :to`, { to: query.to });
}
