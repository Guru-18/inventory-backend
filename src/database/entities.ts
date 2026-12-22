import { Site } from '../site/entity/site.entity';
import { User } from '../user/entity/user.entity';
import { Item } from '../item/entity/item.entity';
import { Supplier } from '../supplier/entity/supplier.entity';
import { Lookup } from '../lookup/entity/lookup.entity';
import { Contractor } from '../site-master/entity/contractor.entity';
import { Staff } from '../site-master/entity/staff.entity';
import { Vehicle } from '../site-master/entity/vehicle.entity';
import { Receipt } from '../receipt/entity/receipt.entity';
import { ReceiptLine } from '../receipt/entity/receipt-line.entity';
import { MaterialOut } from '../material-out/entity/material-out.entity';
import { MaterialOutLine } from '../material-out/entity/material-out-line.entity';
import { Issue } from '../issue/entity/issue.entity';
import { IssueLine } from '../issue/entity/issue-line.entity';
import { IssueReturn } from '../issue-return/entity/issue-return.entity';
import { IssueReturnLine } from '../issue-return/entity/issue-return-line.entity';
import { RentalTransaction } from '../rental/entity/rental-transaction.entity';
import { Indent } from '../indent/entity/indent.entity';
import { IndentLine } from '../indent/entity/indent-line.entity';
import { PurchaseOrder } from '../purchase-order/entity/purchase-order.entity';
import { PurchaseOrderItem } from '../purchase-order/entity/purchase-order-item.entity';
import { PurchaseOrderRevision } from '../purchase-order/entity/purchase-order-revision.entity';
import { Attachment } from '../attachment/entity/attachment.entity';
import { AuditLog } from '../audit/entity/audit-log.entity';
import { DocumentCounter } from '../numbering/entity/document-counter.entity';

export const ENTITIES = [
  Site,
  User,
  Item,
  Supplier,
  Lookup,
  Contractor,
  Staff,
  Vehicle,
  Receipt,
  ReceiptLine,
  MaterialOut,
  MaterialOutLine,
  Issue,
  IssueLine,
  IssueReturn,
  IssueReturnLine,
  RentalTransaction,
  Indent,
  IndentLine,
  PurchaseOrder,
  PurchaseOrderItem,
  PurchaseOrderRevision,
  AuditLog,
  DocumentCounter,
  Attachment,
];
