import {
  BadRequestException, Controller, Delete, ForbiddenException, Get, Injectable, Module, NotFoundException, Param, ParseIntPipe, Post, Query,
  Res, StreamableFile, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsIn, IsInt } from 'class-validator';
import { Type } from 'class-transformer';
import { randomUUID } from 'crypto';
import type { Response } from 'express';
import { createReadStream, existsSync } from 'fs';
import { mkdir, unlink, writeFile } from 'fs/promises';
import * as path from 'path';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService } from '../../common/audit.service';
import { ADMIN_ONLY, REPORTS } from '../../common/auth/roles';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/roles.decorator';
import { Attachment } from '../audit/audit.entity';
import { Role } from '../users/user.entity';
import { detectFileType, mimeOf } from './file-type';

/** Documents that can carry a scan -> who may add one. All of these tables have a site_id. */
const OWNERS: Record<string, Role[]> = {
  receipt: [Role.USER], material_out: [Role.USER], issue: [Role.USER], issue_return: [Role.USER], rental_transaction: [Role.USER],
  indent: [Role.USER], purchase_order: [Role.PURCHASER],
};
const MAX_BYTES = 10 * 1024 * 1024;

class AttachmentQuery {
  @IsIn(Object.keys(OWNERS)) entity: string;
  @Type(() => Number) @IsInt() entityId: number;
}

/** Scanned bills (replaces MRN_PDF_<SITE>.xlsx). Files are in UPLOAD_DIR (default backend/uploads); back this folder up with the database. */
@Injectable()
export class AttachmentsService {
  private readonly root = path.resolve(process.env.UPLOAD_DIR ?? 'uploads');
  constructor(private readonly ds: DataSource, private readonly audit: AuditService) {}

  async list(u: AuthUser, q: AttachmentQuery) {
    await this.checkOwner(this.ds.manager, u, q.entity, q.entityId);
    const rows = await this.ds.getRepository(Attachment).find({ where: { entity: q.entity, entityId: q.entityId }, order: { id: 'ASC' } });
    return rows.map(({ storagePath: _s, ...r }) => r);
  }

  async add(u: AuthUser, q: AttachmentQuery, file?: { originalname: string; buffer: Buffer }) {
    if (!file) throw new BadRequestException('Choose a file');
    if (u.role !== Role.ADMIN && !OWNERS[q.entity].includes(u.role)) throw new ForbiddenException('Your role cannot attach files here');
    const type = detectFileType(file.buffer);
    if (!type) throw new BadRequestException('Only PDF, JPG and PNG files can be attached');
    await this.checkOwner(this.ds.manager, u, q.entity, q.entityId);
    const storagePath = `${q.entity}/${randomUUID()}.${type.ext}`;
    const full = path.join(this.root, storagePath);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, file.buffer, { flag: 'wx' });
    // Browsers send the name as UTF-8 but multer reads it as latin1.
    const fileName = path.basename(Buffer.from(file.originalname, 'latin1').toString('utf8')).slice(-200) || `file.${type.ext}`;
    try {
      return await this.ds.transaction(async (em) => {
        const { storagePath: _s, ...saved } = await em.getRepository(Attachment).save({ ...q, fileName, storagePath, uploadedBy: u.username });
        await this.audit.log(em, u, q.entity, q.entityId, 'ATTACH', null, { fileName });
        return saved;
      });
    } catch (e) {
      await unlink(full).catch(() => undefined);
      throw e;
    }
  }

  async open(u: AuthUser, id: number) {
    const a = await this.find(u, id);
    const full = path.join(this.root, a.storagePath);
    if (!existsSync(full)) throw new NotFoundException('The file is missing on the server. Restore the uploads folder from the backup.');
    return { a, full };
  }

  async remove(u: AuthUser, id: number) {
    const a = await this.find(u, id);
    await this.ds.transaction(async (em) => {
      await em.getRepository(Attachment).delete(id);
      await this.audit.log(em, u, a.entity, a.entityId, 'DETACH', { fileName: a.fileName }, null);
    });
    await unlink(path.join(this.root, a.storagePath)).catch(() => undefined);
    return { ok: true };
  }

  private async find(u: AuthUser, id: number) {
    const a = await this.ds.getRepository(Attachment).findOneBy({ id });
    if (!a) throw new NotFoundException('File not found');
    await this.checkOwner(this.ds.manager, u, a.entity, a.entityId);
    return a;
  }

  /** The document must exist at the working site. The table name comes from the OWNERS list, never from the user. */
  private async checkOwner(em: EntityManager, u: AuthUser, entity: string, entityId: number) {
    if (!Object.keys(OWNERS).includes(entity)) throw new NotFoundException('Document not found');
    if (entity === 'purchase_order' && u.role !== Role.ADMIN && u.role !== Role.PURCHASER) throw new ForbiddenException('Your role cannot see purchase orders');
    const rows = await em.query(`SELECT 1 FROM "${entity}" WHERE id = $1 AND site_id = $2`, [entityId, u.siteId]);
    if (!rows.length) throw new NotFoundException('Document not found at this site');
  }
}

@Controller('attachments')
@Roles(...REPORTS)
export class AttachmentsController {
  constructor(private readonly files: AttachmentsService) {}

  @Get() list(@CurrentUser() u: AuthUser, @Query() q: AttachmentQuery) {
    return this.files.list(u, q);
  }
  @Post() @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_BYTES, files: 1 } }))
  add(@CurrentUser() u: AuthUser, @Query() q: AttachmentQuery, @UploadedFile() file?: { originalname: string; buffer: Buffer }) {
    return this.files.add(u, q, file);
  }
  @Get(':id/file') async file(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Res({ passthrough: true }) res: Response) {
    const { a, full } = await this.files.open(u, id);
    res.set({
      'Content-Type': mimeOf(full), 'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(a.fileName)}`,
    });
    return new StreamableFile(createReadStream(full));
  }
  @Roles(...ADMIN_ONLY) @Delete(':id') remove(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.files.remove(u, id);
  }
}

@Module({ controllers: [AttachmentsController], providers: [AttachmentsService] })
export class AttachmentsModule {}
