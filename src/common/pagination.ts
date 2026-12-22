import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { ObjectLiteral, SelectQueryBuilder } from 'typeorm';

/** Query values every list accepts: ?q=steel&page=2&pageSize=50 */
export class PageQuery {
  /** Search text */
  @IsOptional() @IsString() q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(500) pageSize?: number = 50;
}

/** Masters: ?active=1 leaves out inactive records (used by the pick lists of the forms). */
export class MasterQuery extends PageQuery {
  @IsOptional() @IsString() active?: string;
}

/** The answer of every list: one page of rows, and how many rows there are in total. */
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/**
 * Runs a list query for the requested page only. The filters and the order are already on the
 * query.
 */
export async function fetchPage<T extends ObjectLiteral>(
  listQuery: SelectQueryBuilder<T>,
  query: PageQuery,
): Promise<Page<T>> {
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
