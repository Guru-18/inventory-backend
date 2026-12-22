import { Type } from 'class-transformer';
import { IsIn, IsInt } from 'class-validator';
import { WHO_MAY_ATTACH } from '../attachment-roles';

export class GetAttachmentDto {
  @IsIn(Object.keys(WHO_MAY_ATTACH)) entity: string;
  @Type(() => Number) @IsInt() entityId: number;
}
