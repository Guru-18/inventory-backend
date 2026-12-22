import { Module } from '@nestjs/common';
import { StockModule } from '../stock/stock.module';
import { IndentsController } from './indents.controller';
import { IndentsService } from './indents.service';

@Module({ imports: [StockModule], controllers: [IndentsController], providers: [IndentsService] })
export class IndentsModule {}
