import { Global, Module } from '@nestjs/common';
import { NumberingService } from './numbering.service';

/** Global: every document module asks NumberingService for its next number. */
@Global()
@Module({ providers: [NumberingService], exports: [NumberingService] })
export class NumberingModule {}
