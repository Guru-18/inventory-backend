import { Controller, Get, Module, NotFoundException, Param, Query, Res, StreamableFile } from '@nestjs/common';
import { IsDateString, IsIn, IsOptional, IsString, Matches } from 'class-validator';
import type { Response } from 'express';
import { PURCHASE, REPORTS } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { StockModule } from '../stock/stock.module';
import { reportToXlsx } from './report-xlsx';
import { Report } from './report.types';
import { ReportsService } from './reports.service';

export class ReportQuery {
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
  @IsOptional() @IsDateString() asOn?: string;
  @IsOptional() @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'Month must look like 2026-04' }) month?: string;
  @IsOptional() @IsString() supplier?: string;
  @IsOptional() @IsString() contractor?: string;
  @IsOptional() @IsString() vendor?: string;
  @IsOptional() @IsString() item?: string;
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsIn(['all']) scope?: string;
  @IsOptional() @IsIn(['json', 'xlsx']) format?: string;
}

/** GET /reports/<name>?...&format=xlsx downloads the same report as an Excel file. */
@Controller('reports')
@Roles(...REPORTS)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Roles(...PURCHASE) @Get('rate-ledger')
  async rateLedger(@Query() q: ReportQuery, @Res({ passthrough: true }) res: Response) {
    return this.send('rate-ledger', await this.reports.rateLedger(q), q, res);
  }

  @Get(':name')
  async report(@Param('name') name: string, @CurrentUser() u: AuthUser, @Query() q: ReportQuery, @Res({ passthrough: true }) res: Response) {
    const s = this.reports;
    const run = new Map<string, () => Promise<Report>>([
      ['monthly-stock', () => s.monthlyStock(u, q)], ['vendor-ledger', () => s.vendorLedger(u, q)], ['cumulative-receipt', () => s.cumulativeReceipt(u, q)],
      ['contractor-ledger', () => s.contractorLedger(u, q)], ['contractor-detail', () => s.contractorDetail(u, q)], ['contractor-monthly', () => s.contractorMonthly(u, q)],
      ['diesel', () => s.diesel(u, q)], ['rent', () => s.rent(u, q)], ['on-hire', () => s.onHire(u, q)], ['stock', () => s.stockReport(u, q)], ['item-ledger', () => s.itemLedger(u, q)],
    ]).get(name);
    if (!run) throw new NotFoundException('Report not found');
    return this.send(name, await run(), q, res);
  }

  private async send(name: string, report: Report, q: ReportQuery, res: Response) {
    if (q.format !== 'xlsx') return report;
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${name}-${q.month ?? q.to ?? q.asOn ?? 'report'}.xlsx"`,
    });
    return new StreamableFile(await reportToXlsx(report));
  }
}

@Module({ imports: [StockModule], controllers: [ReportsController], providers: [ReportsService] })
export class ReportsModule {}
