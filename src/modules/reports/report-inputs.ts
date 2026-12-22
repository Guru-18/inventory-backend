import { BadRequestException } from '@nestjs/common';
import { norm } from '../../common/text';
import { monthRange } from './report-rules';
import { ReportQuery } from './reports.dto';

/** Reads and checks what the user selected above a report. Used by all report services. */

/** 2026-04-30 -> 30-04-2026 */
export const formatDate = (date: string) => date.split('-').reverse().join('-');

export function getDateRange(query: ReportQuery) {
  if (!query.from || !query.to) throw new BadRequestException('Select the from and to dates');
  if (query.from > query.to) throw new BadRequestException('The from date is after the to date');
  return {
    from: query.from,
    to: query.to,
    text: `From ${formatDate(query.from)} to ${formatDate(query.to)}`,
  };
}

/** The month, with its first and last day. */
export function getMonth(query: ReportQuery) {
  if (!query.month) throw new BadRequestException('Select the month');
  const { first, last } = monthRange(query.month);
  return { month: query.month, first, last };
}

/** One contractor, or all of them (name = null) when none is selected. */
export function getContractor(query: ReportQuery) {
  if (!query.contractor) return { name: null, text: 'All contractors' };
  const name = norm(query.contractor);
  return { name, text: name };
}
