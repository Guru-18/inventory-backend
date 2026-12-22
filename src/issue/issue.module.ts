import { Module } from '@nestjs/common';
import { StockModule } from '../stock/stock.module';
import { IssueController } from './issue.controller';
import { IssueService } from './issue.service';

@Module({ imports: [StockModule], controllers: [IssueController], providers: [IssueService] })
export class IssueModule {}
