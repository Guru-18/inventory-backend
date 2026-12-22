import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthGuard, RolesGuard } from './common/auth/guards';
import { Public } from './common/auth/roles.decorator';
import { CommonModule } from './common/common.module';
import { dataSourceOptions } from './database/data-source';
import { AuthModule } from './modules/auth/auth.module';
import { IssueReturnsModule } from './modules/issue-returns/issue-returns.module';
import { IssuesModule } from './modules/issues/issues.module';
import { ItemsModule } from './modules/items/items.module';
import { LookupsModule } from './modules/lookups/lookups.module';
import { ReceiptsModule } from './modules/receipts/receipts.module';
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
    TypeOrmModule.forRootAsync({ useFactory: () => ({ ...dataSourceOptions, url: process.env.DATABASE_URL }) }),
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
    // TODO (see PLAN.md): MaterialOutModule, RentalsModule, IndentsModule,
    // PurchaseOrdersModule, ReportsModule (vendor / contractor ledgers, diesel, cumulative receipt)
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
