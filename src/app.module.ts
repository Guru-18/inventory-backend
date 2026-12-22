import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthGuard, RolesGuard } from './common/auth/guards';
import { Public } from './common/auth/roles.decorator';
import { CommonModule } from './common/common.module';
import { dataSourceOptions } from './database/data-source';
import { DbExceptionFilter } from './common/db-exception.filter';
import { AttachmentsModule } from './modules/attachments/attachments.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { IndentsModule } from './modules/indents/indents.module';
import { IssueReturnsModule } from './modules/issue-returns/issue-returns.module';
import { IssuesModule } from './modules/issues/issues.module';
import { ItemsModule } from './modules/items/items.module';
import { LookupsModule } from './modules/lookups/lookups.module';
import { MaterialOutModule } from './modules/material-out/material-out.module';
import { PurchaseOrdersModule } from './modules/purchase-orders/purchase-orders.module';
import { ReceiptsModule } from './modules/receipts/receipts.module';
import { RentalsModule } from './modules/rentals/rentals.module';
import { ReportsModule } from './modules/reports/reports.module';
import { SiteMastersModule } from './modules/site-masters/site-masters.module';
import { SitesModule } from './modules/sites/sites.module';
import { StockModule } from './modules/stock/stock.module';
import { SuppliersModule } from './modules/suppliers/suppliers.module';
import { UsersModule } from './modules/users/users.module';

@Controller('health')
class HealthController {
  @Public() @Get() ok() {
    return { status: 'ok' };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      useFactory: () => ({ ...dataSourceOptions, url: process.env.DATABASE_URL }),
    }),
    CommonModule,
    AuthModule,
    UsersModule,
    SitesModule,
    ItemsModule,
    SuppliersModule,
    LookupsModule,
    SiteMastersModule,
    StockModule,
    ReceiptsModule,
    IssuesModule,
    IssueReturnsModule,
    MaterialOutModule,
    RentalsModule,
    IndentsModule,
    PurchaseOrdersModule,
    ReportsModule,
    AttachmentsModule,
    AuditModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_FILTER, useClass: DbExceptionFilter },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
