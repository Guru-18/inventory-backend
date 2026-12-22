import { Module } from '@nestjs/common';
import { StockModule } from '../stock/stock.module';
import { IssuesController } from './issues.controller';
import { IssuesService } from './issues.service';

@Module({ imports: [StockModule], controllers: [IssuesController], providers: [IssuesService] })
export class IssuesModule {}
