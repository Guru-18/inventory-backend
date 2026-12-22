import { Type } from 'class-transformer';
import { IsIn, IsInt } from 'class-validator';
import { Role } from '../users/user.entity';

/** Documents that can carry a scan -> who may add one. All of these tables have a site_id. */
export const WHO_MAY_ATTACH: Record<string, Role[]> = {
  receipt: [Role.USER],
  material_out: [Role.USER],
  issue: [Role.USER],
  issue_return: [Role.USER],
  rental_transaction: [Role.USER],
  indent: [Role.USER],
  purchase_order: [Role.PURCHASER],
};

export class AttachmentQuery {
  @IsIn(Object.keys(WHO_MAY_ATTACH)) entity: string;
  @Type(() => Number) @IsInt() entityId: number;
}
