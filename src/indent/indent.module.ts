import { Module } from '@nestjs/common';
import { StockModule } from '../stock/stock.module';
import { IndentController } from './indent.controller';
import { IndentService } from './indent.service';

@Module({ imports: [StockModule], controllers: [IndentController], providers: [IndentService] })
export class IndentModule {}
