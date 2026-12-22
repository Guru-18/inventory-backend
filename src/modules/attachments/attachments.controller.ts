import {
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { createReadStream } from 'fs';
import { ADMIN_ONLY, REPORTS } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { AttachmentQuery } from './attachments.dto';
import { AttachmentsService } from './attachments.service';
import { mimeOf } from './file-type';

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

@Controller('attachments')
@Roles(...REPORTS)
export class AttachmentsController {
  constructor(private readonly files: AttachmentsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: AttachmentQuery) {
    return this.files.list(user, query);
  }

  @Post()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_BYTES, files: 1 } }))
  add(
    @CurrentUser() user: AuthUser,
    @Query() query: AttachmentQuery,
    @UploadedFile() file?: { originalname: string; buffer: Buffer },
  ) {
    return this.files.add(user, query, file);
  }

  @Get(':id/file')
  async file(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { attachment, filePath } = await this.files.open(user, id);
    res.set({
      'Content-Type': mimeOf(filePath),
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(attachment.fileName)}`,
    });
    return new StreamableFile(createReadStream(filePath));
  }

  @Roles(...ADMIN_ONLY)
  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.files.remove(user, id);
  }
}
