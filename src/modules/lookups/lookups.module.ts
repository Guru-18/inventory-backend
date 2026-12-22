import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Lookup } from './lookup.entity';
import { LookupsController } from './lookups.controller';
import { LookupsService } from './lookups.service';

@Module({
  imports: [TypeOrmModule.forFeature([Lookup])],
  controllers: [LookupsController],
  providers: [LookupsService],
})
export class LookupsModule {}
