import * as path from 'path';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { existsSync } from 'fs';
import { mkdir, unlink, writeFile } from 'fs/promises';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../utils/common/interfaces/auth-user.interface';
import { Attachment } from './entity/attachment.entity';
import { UserRole } from '../utils/common/enum/user-role.enum';
import { GetAttachmentDto } from './dto/get-attachment.dto';
import { WHO_MAY_ATTACH } from './attachment-roles';
import { detectFileType } from './file-type';

/** Where a file is kept on the server is not told to the browser. */
function withoutStoragePath<T extends { storagePath: string }>(attachment: T) {
  const { storagePath, ...visibleFields } = attachment;
  return visibleFields;
}

/**
 * Scanned bills (replaces MRN_PDF_<SITE>.xlsx). Files are in UPLOAD_DIR (default backend/uploads);
 * back this folder up with the database.
 */
@Injectable()
export class AttachmentService {
  private readonly root = path.resolve(process.env.UPLOAD_DIR ?? 'uploads');

  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  async list(user: AuthUser, query: GetAttachmentDto) {
    await this.checkOwner(this.dataSource.manager, user, query.entity, query.entityId);
    const rows = await this.dataSource
      .getRepository(Attachment)
      .find({ where: { entity: query.entity, entityId: query.entityId }, order: { id: 'ASC' } });
    return rows.map(withoutStoragePath);
  }

  async add(
    user: AuthUser,
    query: GetAttachmentDto,
    file?: { originalname: string; buffer: Buffer },
  ) {
    if (!file) throw new BadRequestException('Choose a file');
    if (user.role !== UserRole.ADMIN && !WHO_MAY_ATTACH[query.entity].includes(user.role)) {
      throw new ForbiddenException('Your role cannot attach files here');
    }
    const type = detectFileType(file.buffer);
    if (!type) throw new BadRequestException('Only PDF, JPG and PNG files can be attached');
    await this.checkOwner(this.dataSource.manager, user, query.entity, query.entityId);
    const storagePath = `${query.entity}/${randomUUID()}.${type.ext}`;
    const filePath = path.join(this.root, storagePath);
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, file.buffer, { flag: 'wx' });
    // Browsers send the name as UTF-8 but multer reads it as latin1.
    const fileName =
      path.basename(Buffer.from(file.originalname, 'latin1').toString('utf8')).slice(-200) ||
      `file.${type.ext}`;
    try {
      return await this.dataSource.transaction(async (manager) => {
        const saved = await manager
          .getRepository(Attachment)
          .save({ ...query, fileName, storagePath, uploadedBy: user.username });
        await this.audit.log(manager, user, query.entity, query.entityId, 'ATTACH', null, {
          fileName,
        });
        return withoutStoragePath(saved);
      });
    } catch (error) {
      // The database refused: do not leave the file behind.
      await unlink(filePath).catch(() => undefined);
      throw error;
    }
  }

  /** Finds the file on the disk, for the download. */
  async open(user: AuthUser, id: number) {
    const attachment = await this.find(user, id);
    const filePath = path.join(this.root, attachment.storagePath);
    if (!existsSync(filePath)) {
      throw new NotFoundException(
        'The file is missing on the server. Restore the uploads folder from the backup.',
      );
    }
    return { attachment, filePath };
  }

  async remove(user: AuthUser, id: number) {
    const attachment = await this.find(user, id);
    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(Attachment).delete(id);
      await this.audit.log(
        manager,
        user,
        attachment.entity,
        attachment.entityId,
        'DETACH',
        { fileName: attachment.fileName },
        null,
      );
    });
    await unlink(path.join(this.root, attachment.storagePath)).catch(() => undefined);
    return { ok: true };
  }

  /** The attachment, if the user may see the document it belongs to. */
  private async find(user: AuthUser, id: number) {
    const attachment = await this.dataSource.getRepository(Attachment).findOneBy({ id });
    if (!attachment) throw new NotFoundException('File not found');
    await this.checkOwner(this.dataSource.manager, user, attachment.entity, attachment.entityId);
    return attachment;
  }

  /**
   * The document must exist at the working site. The table name comes from the WHO_MAY_ATTACH
   * list, never from the user.
   */
  private async checkOwner(
    manager: EntityManager,
    user: AuthUser,
    entity: string,
    entityId: number,
  ) {
    if (!Object.keys(WHO_MAY_ATTACH).includes(entity))
      throw new NotFoundException('Document not found');
    if (
      entity === 'purchase_order' &&
      user.role !== UserRole.ADMIN &&
      user.role !== UserRole.PURCHASER
    ) {
      throw new ForbiddenException('Your role cannot see purchase orders');
    }
    const rows = await manager.query(`SELECT 1 FROM "${entity}" WHERE id = $1 AND site_id = $2`, [
      entityId,
      user.siteId,
    ]);
    if (!rows.length) throw new NotFoundException('Document not found at this site');
  }
}
