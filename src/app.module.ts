import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { JwtAuthGuard } from './auth/guard/jwt.guard';
import { RolesGuard } from './auth/guard/roles.guard';
import { NumberingModule } from './numbering/numbering.module';
import { dataSourceOptions } from './database/data-source';
import { DbExceptionFilter } from './utils/interceptors/db-exception.filter';
import { AttachmentModule } from './attachment/attachment.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { IndentModule } from './indent/indent.module';
import { IssueReturnModule } from './issue-return/issue-return.module';
import { IssueModule } from './issue/issue.module';
import { ItemModule } from './item/item.module';
import { LookupModule } from './lookup/lookup.module';
import { MaterialOutModule } from './material-out/material-out.module';
import { PurchaseOrderModule } from './purchase-order/purchase-order.module';
import { ReceiptModule } from './receipt/receipt.module';
import { RentalModule } from './rental/rental.module';
import { ReportModule } from './report/report.module';
import { SiteMasterModule } from './site-master/site-master.module';
import { SiteModule } from './site/site.module';
import { StockModule } from './stock/stock.module';
import { SupplierModule } from './supplier/supplier.module';
import { UserModule } from './user/user.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      useFactory: () => ({ ...dataSourceOptions, url: process.env.DATABASE_URL }),
    }),
    NumberingModule,
    AuthModule,
    UserModule,
    SiteModule,
    ItemModule,
    SupplierModule,
    LookupModule,
    SiteMasterModule,
    StockModule,
    ReceiptModule,
    IssueModule,
    IssueReturnModule,
    MaterialOutModule,
    RentalModule,
    IndentModule,
    PurchaseOrderModule,
    ReportModule,
    AttachmentModule,
    AuditModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_FILTER, useClass: DbExceptionFilter },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
