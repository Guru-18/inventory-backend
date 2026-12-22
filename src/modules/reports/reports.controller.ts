import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import type { Response } from 'express';
import { PURCHASE, REPORTS } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { ContractorReportsService } from './contractor-reports.service';
import { PurchaseReportsService } from './purchase-reports.service';
import { RentalReportsService } from './rental-reports.service';
import { reportToXlsx } from './report-xlsx';
import { Report } from './report.types';
import { ReportQuery } from './reports.dto';
import { StockReportsService } from './stock-reports.service';

/** GET /reports/<name>?...&format=xlsx downloads the same report as an Excel file. */
@Controller('reports')
@Roles(...REPORTS)
export class ReportsController {
  constructor(
    private readonly stockReports: StockReportsService,
    private readonly purchaseReports: PurchaseReportsService,
    private readonly contractorReports: ContractorReportsService,
    private readonly rentalReports: RentalReportsService,
  ) {}

  @Roles(...PURCHASE)
  @Get('rate-ledger')
  async rateLedger(@Query() query: ReportQuery, @Res({ passthrough: true }) res: Response) {
    const report = await this.purchaseReports.rateLedger(query);
    return this.send('rate-ledger', report, query, res);
  }

  @Get(':name')
  async report(
    @Param('name') name: string,
    @CurrentUser() user: AuthUser,
    @Query() query: ReportQuery,
    @Res({ passthrough: true }) res: Response,
  ) {
    const report = await this.runReport(name, user, query);
    return this.send(name, report, query, res);
  }

  /** The name in the address decides which report is made. */
  private runReport(name: string, user: AuthUser, query: ReportQuery): Promise<Report> {
    switch (name) {
      case 'monthly-stock':
        return this.stockReports.monthlyStock(user, query);
      case 'stock':
        return this.stockReports.stockReport(user, query);
      case 'item-ledger':
        return this.stockReports.itemLedger(user, query);
      case 'diesel':
        return this.stockReports.diesel(user, query);
      case 'vendor-ledger':
        return this.purchaseReports.vendorLedger(user, query);
      case 'cumulative-receipt':
        return this.purchaseReports.cumulativeReceipt(user, query);
      case 'contractor-ledger':
        return this.contractorReports.contractorLedger(user, query);
      case 'contractor-detail':
        return this.contractorReports.contractorDetail(user, query);
      case 'contractor-monthly':
        return this.contractorReports.contractorMonthly(user, query);
      case 'rent':
        return this.rentalReports.rent(user, query);
      case 'on-hire':
        return this.rentalReports.onHire(user, query);
      default:
        throw new NotFoundException('Report not found');
    }
  }

  /** Sends the report as JSON for the screen, or as an Excel file. */
  private async send(name: string, report: Report, query: ReportQuery, res: Response) {
    if (query.format !== 'xlsx') return report;

    const period = query.month ?? query.to ?? query.asOn ?? 'report';
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${name}-${period}.xlsx"`,
    });
    return new StreamableFile(await reportToXlsx(report));
  }
}
