import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { Roles } from '../auth/decorator/roles.decorator';
import { ADMIN_ONLY } from '../utils/common/constants/role-groups';
import { AuditService } from './audit.service';
import { GetAuditDto } from './dto/get-audit.dto';

/**
 * Change log viewer (replaces the hidden [Log] sheet). q searches the user name and the saved
 * values.
 */
@Controller('audit')
@Roles(...ADMIN_ONLY)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  list(@Query() query: GetAuditDto) {
    return this.auditService.list(query);
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.auditService.get(id);
  }
}
