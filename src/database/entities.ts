import { Site } from '../modules/sites/site.entity';
import { User } from '../modules/users/user.entity';
import { Item } from '../modules/items/item.entity';
import { Supplier } from '../modules/suppliers/supplier.entity';
import { Lookup } from '../modules/lookups/lookup.entity';
import { Contractor, Staff, Vehicle } from '../modules/site-masters/site-masters.entities';
import { Receipt, ReceiptLine } from '../modules/receipts/receipt.entity';
import { MaterialOut, MaterialOutLine } from '../modules/material-out/material-out.entity';
import { Issue, IssueLine } from '../modules/issues/issue.entity';
import { IssueReturn, IssueReturnLine } from '../modules/issue-returns/issue-return.entity';
import { RentalTransaction } from '../modules/rentals/rental.entity';
import { Indent, IndentLine } from '../modules/indents/indent.entity';
import {
  PurchaseOrder,
  PurchaseOrderItem,
  PurchaseOrderRevision,
} from '../modules/purchase-orders/purchase-order.entity';
import { Attachment, AuditLog, DocumentCounter } from '../modules/audit/audit.entity';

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
