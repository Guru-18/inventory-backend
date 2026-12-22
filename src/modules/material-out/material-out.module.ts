import { Module } from '@nestjs/common';
import { StockModule } from '../stock/stock.module';
import { MaterialOutController } from './material-out.controller';
import { MaterialOutService } from './material-out.service';

@Module({
  imports: [StockModule],
  controllers: [MaterialOutController],
  providers: [MaterialOutService],
})
export class MaterialOutModule {}
