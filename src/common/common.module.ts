import { Global, Module } from '@nestjs/common';
import { AuditService } from './audit.service';
import { NumberingService } from './numbering.service';

@Global()
@Module({ providers: [NumberingService, AuditService], exports: [NumberingService, AuditService] })
export class CommonModule {}
