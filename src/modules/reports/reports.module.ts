import { Module } from '@nestjs/common';
import { StockModule } from '../stock/stock.module';
import { ContractorReportsService } from './contractor-reports.service';
import { PurchaseReportsService } from './purchase-reports.service';
import { RentalReportsService } from './rental-reports.service';
import { ReportsController } from './reports.controller';
import { StockReportsService } from './stock-reports.service';

@Module({
  imports: [StockModule],
  controllers: [ReportsController],
  providers: [
    StockReportsService,
    PurchaseReportsService,
    ContractorReportsService,
    RentalReportsService,
  ],
})
export class ReportsModule {}
