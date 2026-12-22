/** The answer of every list: one page of rows, and how many rows there are in total. */
export interface PaginationResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
