/**
 * One-time migration of the legacy Excel data into PostgreSQL.
 *
 *   npm run import:excel -- --site "TREVOC GURUGRAM" --dir ../legacy/data --file-suffix "INVENTORY PROGRAM"
 *
 * --site         Site name in the new database (created if missing). Required.
 * --dir          Folder with the legacy files (default: $LEGACY_DATA_DIR or ../legacy/data).
 * --file-suffix  The <SITE> part of the legacy file names, e.g. MRN_<suffix>.xlsx (default: same as --site).
 * --itemmaster   Optional path to itemmaster.xlsx (sheets Item_master, Suppliers, SITES, userinfo, Variables).
 * --update-masters  Also correct items / suppliers / sites that already exist with the values of itemmaster.xlsx.
 * --skip-users   Do not create the logins of the userinfo sheet.
 * --dry-run      Rehearse and report only; everything is rolled back.
 *
 * Re-running for the same site is safe: documents that already exist (same site + number) are skipped.
 * Rows with SL_NO = 0 are the template/sample rows the VBA kept at the top of each sheet and are skipped.
 * Items / suppliers missing from the master are created from the transaction rows (flagged in the summary).
 */
import * as fs from 'fs';
import * as path from 'path';
import * as bcrypt from 'bcryptjs';
import ExcelJS from 'exceljs';
import { EntityManager } from 'typeorm';
import dataSource from '../src/database/data-source';
import { cleanVehicleNo, decideGstType, toStockQty } from '../src/utils/calc/receipt-calc';
import { norm, normOrNull } from '../src/utils/helpers/text';
import { Site } from '../src/site/entity/site.entity';
import { Item } from '../src/item/entity/item.entity';
import { Supplier } from '../src/supplier/entity/supplier.entity';
import { SupplierType } from '../src/utils/common/enum/supplier-type.enum';
import { Lookup } from '../src/lookup/entity/lookup.entity';
import { UserRole } from '../src/utils/common/enum/user-role.enum';
import { User } from '../src/user/entity/user.entity';
import { Contractor } from '../src/site-master/entity/contractor.entity';
import { Staff } from '../src/site-master/entity/staff.entity';
import { Vehicle } from '../src/site-master/entity/vehicle.entity';
import { Receipt } from '../src/receipt/entity/receipt.entity';
import { ReceiptLine } from '../src/receipt/entity/receipt-line.entity';
import { MaterialOut } from '../src/material-out/entity/material-out.entity';
import { MaterialOutLine } from '../src/material-out/entity/material-out-line.entity';
import { Issue } from '../src/issue/entity/issue.entity';
import { IssueLine } from '../src/issue/entity/issue-line.entity';
import { IssueReturn } from '../src/issue-return/entity/issue-return.entity';
import { IssueReturnLine } from '../src/issue-return/entity/issue-return-line.entity';
import { RentalTransaction } from '../src/rental/entity/rental-transaction.entity';
import { Indent } from '../src/indent/entity/indent.entity';
import { IndentLine } from '../src/indent/entity/indent-line.entity';

type Row = Record<string, unknown>;

// ---------- CLI ----------
function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const SITE = arg('site');
const DIR = path.resolve(arg('dir') ?? process.env.LEGACY_DATA_DIR ?? path.join(__dirname, '../../legacy/data'));
const SUFFIX = arg('file-suffix') ?? SITE;
const ITEMMASTER = arg('itemmaster');
const DRY = process.argv.includes('--dry-run');
const UPDATE = process.argv.includes('--update-masters');
const SKIP_USERS = process.argv.includes('--skip-users');

const summary: Record<string, number> = {};
const bump = (k: string, n = 1) => (summary[k] = (summary[k] ?? 0) + n);
const warnings: string[] = [];

// ---------- value helpers ----------
const key = (h: unknown) => String(h ?? '').trim().toUpperCase().replace(/\s+/g, '_');

async function readSheet(file: string, sheet: string): Promise<Row[]> {
  if (!fs.existsSync(file)) return [];
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const ws = wb.worksheets.find((w) => w.name.toLowerCase() === sheet.toLowerCase());
  if (!ws) {
    warnings.push(`Sheet "${sheet}" not found in ${path.basename(file)}`);
    return [];
  }
  // find the header row: first row (within 5) whose first cell looks like a header
  let headerRowNo = 1;
  for (let r = 1; r <= 5; r++) {
    const v = key(cellValue(ws.getRow(r).getCell(1).value));
    if (['SL_NO', 'SLNO', 'INDENTNO', 'SITE_NAME', 'ITEM_CODE', 'SUPPLIER_NAME', 'NAME', 'ID'].includes(v)) {
      headerRowNo = r;
      break;
    }
  }
  const headers: string[] = [];
  ws.getRow(headerRowNo).eachCell({ includeEmpty: true }, (c, col) => (headers[col] = key(cellValue(c.value))));
  const rows: Row[] = [];
  ws.eachRow({ includeEmpty: false }, (row, rowNo) => {
    if (rowNo <= headerRowNo) return;
    const obj: Row = {};
    let any = false;
    row.eachCell({ includeEmpty: false }, (c, col) => {
      const h = headers[col];
      if (!h) return;
      const v = cellValue(c.value);
      if (v !== null && v !== '') any = true;
      obj[h] = v;
    });
    if (any) rows.push(obj);
  });
  return rows;
}

function cellValue(v: ExcelJS.CellValue): unknown {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v;
  if (typeof v === 'object') {
    if ('result' in v) return (v as ExcelJS.CellFormulaValue).result ?? null;
    if ('richText' in v) return (v as ExcelJS.CellRichTextValue).richText.map((t) => t.text).join('');
    if ('text' in v) return (v as ExcelJS.CellHyperlinkValue).text;
    if ('error' in v) return null;
  }
  return v;
}

function num(v: unknown): number {
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const n = Number(String(v).replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : 0;
}

function int(v: unknown): number | null {
  const n = num(v);
  return n > 0 ? Math.trunc(n) : null;
}

/** Accepts Date objects (Excel serial already converted by exceljs) or 'dd-mm-yyyy' / 'dd/mm/yyyy' strings. */
function date(v: unknown): string | null {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date) {
    if (v.getUTCFullYear() < 1990) return null; // time-only cells come through as 1899-12-30
    return v.toISOString().slice(0, 10);
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return null;
}

function str(v: unknown, max = 200): string | null {
  const s = normOrNull(v instanceof Date ? date(v) : v);
  return s ? s.slice(0, max) : null;
}

const isTemplateRow = (r: Row) => r.SL_NO === 0 || r.SLNO === 0;

function groupBy<T>(rows: T[], fn: (r: T) => string | number | null, label = 'rows'): Map<string | number, T[]> {
  const m = new Map<string | number, T[]>();
  let skipped = 0;
  for (const r of rows) {
    const k = fn(r);
    if (k === null) {
      skipped++;
      continue;
    }
    (m.get(k) ?? m.set(k, []).get(k)!).push(r);
  }
  if (skipped) warnings.push(`${skipped} ${label} have no document number and were skipped`);
  return m;
}


/**
 * Rows whose document number is blank/0 are real entries in the legacy data (e.g. issues typed without a slip no).
 * Give each such row its own new number after the current maximum so nothing is lost, and report it.
 */
const ORPHAN_BASE = 900_000_000; // reserved range for legacy rows that had no document number
const TYPO_LIMIT = 1_000_000; // legacy numbers above this are treated as typos for the running counter

function numberOrphans(rows: Row[], col: string, label: string) {
  let next = ORPHAN_BASE;
  const assigned: number[] = [];
  for (const r of rows) {
    if (int(r[col]) === null) {
      r[col] = ++next;
      assigned.push(next);
    }
  }
  if (assigned.length) {
    warnings.push(`${assigned.length} ${label} had no number; given numbers ${assigned[0]}..${assigned[assigned.length - 1]} (check them)`);
  }
  const typos = [...new Set(rows.map((r) => int(r[col]) ?? 0).filter((n) => n >= TYPO_LIMIT && n < ORPHAN_BASE))];
  if (typos.length) warnings.push(`${label}: suspicious numbers (typos?) kept as-is but ignored for the running counter: ${typos.slice(0, 10).join(', ')}`);
}

/** Warn when one legacy document number has rows with different dates (the first row's date is used). */
function warnMixedDates(groups: Map<string | number, Row[]>, dateCol: string, label: string) {
  const mixed = [...groups].filter(([, rows]) => new Set(rows.map((r) => date(r[dateCol]))).size > 1).map(([k]) => k);
  if (mixed.length) warnings.push(`${mixed.length} ${label} numbers have rows with different dates (first date used): ${mixed.slice(0, 10).join(', ')}`);
}

// ---------- master data ----------
class Masters {
  items = new Map<string, Item>();
  suppliers = new Map<string, Supplier>();
  constructor(private em: EntityManager) {}

  async load() {
    for (const i of await this.em.getRepository(Item).find()) this.items.set(i.code, i);
    for (const s of await this.em.getRepository(Supplier).find()) this.suppliers.set(s.name, s);
  }

  /** Returns the item, creating a minimal master row if the code is unknown. Codes 'NA' / blank get a generated code. */
  async item(codeRaw: unknown, desc: unknown, unit: unknown, extra: Partial<Item> = {}): Promise<Item> {
    let code = str(codeRaw, 40);
    const description = str(desc, 300) ?? 'UNKNOWN ITEM';
    if (!code || code === '0') code = `LEGACY-${description.replace(/[^A-Z0-9]/g, '').slice(0, 24)}`;
    const found = this.items.get(code);
    if (found) return found;
    const item = this.em.getRepository(Item).create({
      code, description, unit: str(unit, 20) ?? 'NOS', gstRate: 0, isActive: true, ...extra,
    });
    if (!DRY) await this.em.getRepository(Item).save(item);
    this.items.set(code, item);
    bump('items created from transactions');
    return item;
  }

  async supplier(nameRaw: unknown, gstinRaw: unknown, type = SupplierType.SUPPLIER): Promise<Supplier> {
    const name = (str(nameRaw, 200) ?? 'UNKNOWN SUPPLIER').replace(/\n/g, ' ');
    const found = this.suppliers.get(name);
    if (found) return found;
    const gstin = str(gstinRaw, 15);
    const s = this.em.getRepository(Supplier).create({
      name, type, gstin, stateCode: gstin && /^\d{2}/.test(gstin) ? gstin.slice(0, 2) : null, isActive: true,
    });
    if (!DRY) await this.em.getRepository(Supplier).save(s);
    this.suppliers.set(name, s);
    bump('suppliers created from transactions');
    return s;
  }
}

/** Spellings of one unit in the old files. Any other difference is a really different unit. */
const UNIT_SPELLING: Record<string, string> = { BAG: 'BAGS', KG: 'KGS', MTRS: 'MTR', 'PKT.': 'PKT', SQMTR: 'SQM' };
const sameUnit = (a: string, b: string) => (UNIT_SPELLING[a] ?? a) === (UNIT_SPELLING[b] ?? b);

/** Old names of drop-down values -> the names the app uses. */
const LOOKUP_NAMES: Record<string, string> = {
  'CHARGABLE ISSUE': 'CHARGEABLE ISSUE', 'CHARGABLE RETURN': 'CHARGEABLE ISSUE RETURN',
  'RETURN FREE ISSUE': 'FREE ISSUE RETURN',
};

const stateCodeOf = (v: unknown) => {
  const digits = String(v ?? '').trim();
  return /^\d{1,2}$/.test(digits) ? digits.padStart(2, '0') : null;
};
const phone = (v: unknown) => (num(v) === 0 && /^0*$/.test(String(v ?? '').trim()) ? null : str(v, 40));
/** Only the values that are filled in, so an empty Excel cell never clears something in the database. */
const filled = <T extends object>(values: T) =>
  Object.fromEntries(Object.entries(values).filter(([, v]) => v !== null && v !== undefined)) as Partial<T>;

async function importSites(em: EntityManager, file: string) {
  const repo = em.getRepository(Site);
  for (const r of await readSheet(file, 'SITES')) {
    const name = str(r.SITE_NAME, 120);
    if (!name) continue;
    const values = filled({
      state: str(r.STATE, 60), stateCode: stateCodeOf(r.STATECODE), gstin: str(r.GST_NO, 15),
      billingAddress: str(r.BILLING_ADDRESS, 500), address: str(r.SHIPPING_ADDRESS, 500),
      contactPerson: str(r.CONTACT_PERSON, 120), contactNo: phone(r.CONTACT_NO),
    });
    if (values.gstin && values.stateCode && values.gstin.slice(0, 2) !== values.stateCode) {
      warnings.push(`Site ${name}: state code ${values.stateCode} does not fit GSTIN ${values.gstin}`);
    }
    const found = await repo.findOneBy({ name });
    if (found && !UPDATE) continue;
    if (found && values.stateCode && found.stateCode !== values.stateCode) {
      warnings.push(`Site ${name}: state code ${found.stateCode} -> ${values.stateCode}`);
    }
    await repo.save(found ? Object.assign(found, values) : repo.create({ name, ...values }));
    bump(found ? 'sites updated' : 'sites');
  }
}

async function importItems(em: EntityManager, file: string, m: Masters) {
  const byCode = new Map<string, Row[]>();
  for (const r of await readSheet(file, 'Item_master')) {
    const code = str(r.ITEM_CODE, 40);
    if (code) (byCode.get(code) ?? byCode.set(code, []).get(code)!).push(r);
  }
  const toSave: Item[] = [];
  const twoItems: string[] = [], keptUnits: string[] = [], badGst: string[] = [];
  let conversions = 0;
  for (const [code, rows] of byCode) {
    const found = m.items.get(code);
    if (new Set(rows.map((r) => str(r.ITEM_DESCRIPTION, 300))).size > 1) twoItems.push(code);
    if (found && !UPDATE) continue;
    // A code used for two items: take the row of the item we already know, otherwise the first one.
    const r = rows.find((x) => found && str(x.ITEM_DESCRIPTION, 300) === found.description) ?? rows[0];
    const gst = num(r.GST);
    if (![0, 5, 12, 18, 28, 40].includes(gst) || str(r.GST) === null || (gst === 0 && String(r.GST).trim() !== '0')) badGst.push(code);
    // UNIT1/CONVERSION (e.g. bought in MT, kept in KGS) is not loaded: the app shows one unit per item,
    // so the converted stock would be shown in the wrong unit.
    const c1 = num(r.CONVERSION1), c2 = num(r.CONVERSION2);
    if (c1 && c2 && c1 !== c2) conversions++;
    let unit = str(r.UNIT, 20) ?? found?.unit ?? 'NOS';
    if (found && !sameUnit(found.unit, unit)) {
      keptUnits.push(`${code} ${found.unit} (master ${unit})`);
      unit = found.unit; // the quantities in the database are in this unit
    }
    const values = {
      description: str(r.ITEM_DESCRIPTION, 300) ?? found?.description ?? code, unit, gstRate: gst,
      isActive: str(r.IS_ACTIVE, 5) !== 'NO',
      ...filled({ hsnCode: str(r.HSN_NUMBER ?? r.HSN_CODE, 20), materialHead: str(r.MATERIAL_HEAD, 80) }),
    };
    const item = found ? Object.assign(found, values) : em.getRepository(Item).create({ code, ...values });
    m.items.set(code, item);
    toSave.push(item);
    bump(found ? 'items updated' : 'items (master)');
  }
  await em.getRepository(Item).save(toSave, { chunk: 500 });
  if (twoItems.length) warnings.push(`${twoItems.length} item codes are used for two different items in the master (one kept): ${twoItems.join(', ')}`);
  if (keptUnits.length) warnings.push(`${keptUnits.length} items keep the unit of their entries: ${keptUnits.join('; ')}`);
  if (badGst.length) warnings.push(`${badGst.length} items have no or an unusual GST rate in the master: ${badGst.join(', ')}`);
  if (conversions) warnings.push(`${conversions} items have a unit conversion in the master; not loaded`);
}

async function importSuppliers(em: EntityManager, file: string, m: Masters) {
  const types = new Set(Object.values(SupplierType) as string[]);
  const seen = new Set<string>();
  const toSave: Supplier[] = [];
  for (const r of await readSheet(file, 'Suppliers')) {
    const name = str(r.SUPPLIER_NAME, 200);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const found = m.suppliers.get(name);
    if (found && !UPDATE) continue;
    const type = str(r.SUPPLIER_TYPE, 20) ?? 'SUPPLIER';
    let gstin = str(r.SUPPLIER_GSTNO, 15);
    if (found?.gstin && gstin && found.gstin !== gstin) {
      const valid = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(gstin);
      warnings.push(`Supplier ${name}: GSTIN ${found.gstin} in the MRNs, ${gstin} in the master; ${valid ? 'master' : 'MRN'} used`);
      if (!valid) gstin = found.gstin;
    }
    const email = String(r.EMAIL_ADDRESS ?? '').trim();
    const values = {
      type: (types.has(type) ? type : 'SUPPLIER') as SupplierType, isActive: str(r.IS_ACTIVE, 5) !== 'NO',
      ...filled({
        gstin, stateCode: stateCodeOf(r.STATECODE) ?? (gstin && /^\d{2}/.test(gstin) ? gstin.slice(0, 2) : null),
        address: str(r.ADDRESS, 500), state: str(r.STATE, 60), contactPerson: str(r.CONTACT_PERSON, 120),
        contactNo: phone(r.CONTACT_NO), mobileNo: phone(r.MOBILE_NO), email: email.includes('@') ? email.slice(0, 120) : null,
      }),
    };
    const supplier = found ? Object.assign(found, values) : em.getRepository(Supplier).create({ name, ...values });
    m.suppliers.set(name, supplier);
    toSave.push(supplier);
    bump(found ? 'suppliers updated' : 'suppliers (master)');
  }
  await em.getRepository(Supplier).save(toSave, { chunk: 200 });
}

/** Legacy passwords are plain text: only their hash is stored. Login ignores upper / lower case, so names must differ in more. */
async function importUsers(em: EntityManager, file: string) {
  const repo = em.getRepository(User);
  const find = (username: string) =>
    repo.createQueryBuilder('u').where('LOWER(u.username) = LOWER(:username)', { username }).getOne();
  const added = new Set<number>();
  for (const r of await readSheet(file, 'userinfo')) {
    let username = String(r.NAME ?? '').trim();
    const password = String(r.PASSWORD ?? '');
    if (!username || !password) continue;
    const type = str(r.TYPE, 20) ?? 'USER';
    const role = type === 'ADMINISTRATOR' ? UserRole.ADMIN : (Object.values(UserRole).find((x) => x === type) ?? UserRole.USER);
    const same = await find(username);
    if (same && added.has(same.id) && same.role !== role) username = `${username} ${role.toLowerCase()}`; // one name, two roles
    if (await find(username)) { warnings.push(`User ${username}: exists already, skipped`); continue; }
    const siteName = str(r.SITENAME, 120);
    const site = siteName ? await em.getRepository(Site).findOneBy({ name: siteName }) : null;
    if (role === UserRole.USER && !site) { warnings.push(`User ${username}: site ${siteName} not found, skipped`); continue; }
    const saved = await repo.save({
      username, role, siteId: site?.id ?? null, validUpto: date(r.VALIDUPTO), isActive: str(r.STATUS, 10) === 'LIVE',
      passwordHash: await bcrypt.hash(password, 10),
    });
    added.add(saved.id);
    bump('users');
  }
}

async function importItemMaster(em: EntityManager, file: string, m: Masters) {
  if (!fs.existsSync(file)) throw new Error(`Item master not found: ${file}`);
  await importSites(em, file);
  await importItems(em, file, m);
  await importSuppliers(em, file, m);
  if (!SKIP_USERS) await importUsers(em, file);
  // Variables: one column per drop-down
  const COLS: Record<string, string> = {
    UNIT: 'UNIT', ISSUE_TYPES: 'ISSUE_TYPE', RETURN_TYPES: 'RETURN_TYPE', USED_FOR: 'USED_FOR',
    TRANSPORTATION_MODE: 'TRANSPORTATION_MODE', MATERIAL_TYPE: 'MATERIAL_TYPE', GST_RATE: 'GST_RATE',
    PAYMENTTERMS: 'PAYMENT_TERMS', FREIGHTTERMS: 'FREIGHT_TERMS', MACHINERY_TYPE: 'MACHINERY_TYPE',
    RENTAL_UNIT: 'RENTAL_UNIT', RENTAL_ITEMS: 'RENTAL_ITEM',
  };
  for (const r of await readSheet(file, 'Variables')) {
    for (const [col, category] of Object.entries(COLS)) {
      const text = str(r[col]);
      const value = text && (LOOKUP_NAMES[text] ?? text);
      if (value) await em.createQueryBuilder().insert().into(Lookup).values({ category, value, siteId: 0 }).orIgnore().execute();
    }
    const cluster = str(r.CLUSTERNAME, 120), tower = str(r.TOWERNAME, 80);
    if (cluster && tower) {
      const site = await em.getRepository(Site).findOneBy({ name: cluster });
      if (site) await em.createQueryBuilder().insert().into(Lookup).values({ category: 'TOWER', value: tower, siteId: site.id }).orIgnore().execute();
    }
  }
}

// ---------- transactions ----------
async function bumpCounter(em: EntityManager, siteId: number, docType: string, value: number) {
  if (DRY || !value) return;
  if (value >= TYPO_LIMIT) return; // never let a typo push the counter into the millions
  await em.query(
    `INSERT INTO document_counter (site_id, doc_type, last_no) VALUES ($1,$2,$3)
     ON CONFLICT (site_id, doc_type) DO UPDATE SET last_no = GREATEST(document_counter.last_no, EXCLUDED.last_no)`,
    [siteId, docType, value],
  );
}

async function importReceipts(em: EntityManager, site: Site, m: Masters, file: string) {
  const rows = (await readSheet(file, 'MRN')).filter((r) => !isTemplateRow(r));
  numberOrphans(rows, 'RV_NO', 'MRN rows');
  const groups = groupBy(rows, (r) => int(r.RV_NO), 'MRN rows');
  warnMixedDates(groups, 'DATE', 'MRN');
  let maxNo = 0;
  for (const [rvNo, lines] of groups) {
    if (Number(rvNo) < TYPO_LIMIT) maxNo = Math.max(maxNo, Number(rvNo));
    if (await em.getRepository(Receipt).exist({ where: { siteId: site.id, rvNo: Number(rvNo) } })) { bump('receipts skipped (exist)'); continue; }
    const h = lines[0];
    const supplier = await m.supplier(h.SUPPLIERNAME, h.SUPPLIER_GST_NO);
    const gstin = str(h.SUPPLIER_GST_NO, 15);
    const docLines: ReceiptLine[] = [];
    for (const [i, r] of lines.entries()) {
      const item = await m.item(r.ITEM_CODE, r.ITEM_DESCRIPTION, r.UNIT, { hsnCode: str(r.HSN_CODE, 20), materialHead: str(r.MATERIAL_HEAD, 80) });
      const accepted = num(r.ACCEPTED_QTY);
      docLines.push(em.getRepository(ReceiptLine).create({
        lineNo: i + 1, itemId: item.id ?? null, itemCode: item.code, itemDescription: str(r.ITEM_DESCRIPTION, 300) ?? item.description,
        hsnCode: str(r.HSN_CODE, 20), make: str(r.MAKE, 80), size: str(r.SIZE, 80), unit: str(r.UNIT, 20) ?? item.unit,
        invoiceQty: num(r.CHALLAN_INVOICE_QTY), acceptedQty: accepted, stockQty: toStockQty(accepted, item.conversion1, item.conversion2),
        tolerancePct: num(r.TOLERANCE), rate: num(r.RATE), discountPct: num(r.DISCOUNT), amount: num(r.AMOUNT),
        cgstRate: num(r.CGST_TAX_RATE), cgstAmount: num(r.CGST_AMOUNT), sgstRate: num(r.SGST_TAX_RATE), sgstAmount: num(r.SGST_AMOUNT),
        igstRate: num(r.IGST_TAX_RATE), igstAmount: num(r.IGST_AMOUNT), lineTotal: num(r.INVOICE_AMOUNT), materialHead: str(r.MATERIAL_HEAD, 80),
      }));
    }
    const d = date(h.DATE);
    if (!d) { warnings.push(`MRN ${rvNo}: no valid date, skipped`); continue; }
    const receipt = em.getRepository(Receipt).create({
      siteId: site.id, rvNo: Number(rvNo), date: d, gateEntryNo: str(h.GATE_ENTRY_NO, 40),
      supplierId: supplier.id ?? null, supplierName: supplier.name, supplierGstin: gstin,
      receiptType: str(h.RECEIPT_TYPE, 20) ?? 'PURCHASE',
      gstType: num(h.IGST_TAX_RATE) > 0 ? 'IGST' : num(h.CGST_TAX_RATE) > 0 ? 'CGST_SGST' : decideGstType(gstin, site.stateCode),
      challanNo: str(h.CHALLAN_NO, 60), challanDate: date(h.CHALLAN_DATE), invoiceNo: str(h.INVOICE_NO, 60), invoiceDate: date(h.INVOICE_DATE),
      poNo: str(h.PO_NO, 60), weighSlipNo: str(h.WEIGH_SLIP_NO, 40), transportationMode: str(h.TRANSPORTATION_MODE, 40),
      vehicleNo: str(h.VEHICLE_NO) ? cleanVehicleNo(String(h.VEHICLE_NO)).slice(0, 20) : null,
      grossWeight: num(h.GROSS_WEIGHT), vehicleInDate: date(h.VEHICLE_IN_DATE), tareWeight: num(h.TARE_WEIGHT), tareWeightDate: date(h.TARE_WEIGHT_DATE),
      moistureDeduction: num(h.MOISTURE_DEDUCTION), netReceiptWeight: num(h.NET_RECEIPT_WEIGHT),
      ewayBillNo: str(h.EWAYBILL_NO, 40), operatorName: str(h.OPERATOR_NAME, 120), remarks: str(h.REMARKS, 1000),
      tcsAmount: lines.reduce((s, r) => s + num(r.TCS_AMOUNT), 0),
      grossAmount: lines.reduce((s, r) => s + num(r.GROSS_AMOUNT), 0),
      createdBy: str(h.ENTRY_MADE_BY, 60) ?? 'IMPORT', lines: docLines,
    });
    if (!DRY) await em.getRepository(Receipt).save(receipt);
    bump('receipts'); bump('receipt lines', docLines.length);
  }
  await bumpCounter(em, site.id, 'RECEIPT', maxNo);
}

async function importIssues(em: EntityManager, site: Site, m: Masters, file: string) {
  const rows = (await readSheet(file, 'issues')).filter((r) => !isTemplateRow(r));
  numberOrphans(rows, 'ISSUE_SLIP_NO', 'issue rows');
  const groups = groupBy(rows, (r) => int(r.ISSUE_SLIP_NO), 'issue rows');
  warnMixedDates(groups, 'ISSUE_DATE', 'issue slip');
  let maxNo = 0;
  for (const [slipNo, lines] of groups) {
    if (Number(slipNo) < TYPO_LIMIT) maxNo = Math.max(maxNo, Number(slipNo));
    if (await em.getRepository(Issue).exist({ where: { siteId: site.id, slipNo: Number(slipNo) } })) { bump('issues skipped (exist)'); continue; }
    const h = lines[0];
    const d = date(h.ISSUE_DATE);
    if (!d) { warnings.push(`Issue slip ${slipNo}: no valid date, skipped`); continue; }
    const docLines: IssueLine[] = [];
    for (const [i, r] of lines.entries()) {
      const item = await m.item(r.ITEM_CODE, r.ITEM_DESCRIPTION, r.UNIT, { materialHead: str(r.MATERIAL_HEAD, 80) });
      docLines.push(em.getRepository(IssueLine).create({
        lineNo: i + 1, itemId: item.id ?? null, itemCode: item.code, itemDescription: str(r.ITEM_DESCRIPTION, 300) ?? item.description,
        make: str(r.MAKE, 80), unit: str(r.UNIT, 20) ?? item.unit, qtyRequested: num(r.QTY_REQUESTED), qtyIssued: num(r.QTY_ISSUED),
        materialHead: str(r.MATERIAL_HEAD, 80), usedFor: str(r.USED_FOR, 200), stockTransferStatus: str(r.STOCK_TRANSFER_STATUS, 60),
        rate: num(r.RATE), amount: num(r.AMOUNT), gstPct: num(r.GST), totalAmount: num(r.TOTALAMOUNT),
        handlingCharge: num(r.HANDLING_CHARGE), totalDebitAmount: num(r.TOTAL_DEBIT_AMOUNT),
      }));
    }
    const issue = em.getRepository(Issue).create({
      siteId: site.id, slipNo: Number(slipNo), date: d, location: str(h.LOCATION, 120), towerName: str(h.TOWER_NAME, 80),
      area: str(h.AREA, 80), issueType: (str(h.ISSUE_TYPE, 40) ?? 'FREE ISSUE').replace('CHARGABLE', 'CHARGEABLE'),
      requestedBy: str(h.REQUESTED_BY, 120), contractorName: str(h.PC_NAME, 200), receiverName: str(h.RECEIVER_NAME, 120),
      vehicleMachineNo: str(h.VEHICLEMACHINENO, 40), remarks: str(h.REMARKS, 1000), createdBy: str(h.ENTRY_MADE_BY, 60) ?? 'IMPORT',
      lines: docLines,
    });
    if (!DRY) await em.getRepository(Issue).save(issue);
    bump('issues'); bump('issue lines', docLines.length);
  }
  await bumpCounter(em, site.id, 'ISSUE', maxNo);
}

async function importIssueReturns(em: EntityManager, site: Site, m: Masters, file: string) {
  const rows = (await readSheet(file, 'IssueReturn')).filter((r) => !isTemplateRow(r));
  numberOrphans(rows, 'RETURN_SLIP_NO', 'return rows');
  const groups = groupBy(rows, (r) => int(r.RETURN_SLIP_NO), 'return rows');
  warnMixedDates(groups, 'RETURN_DATE', 'return slip');
  let maxNo = 0;
  for (const [slipNo, lines] of groups) {
    if (Number(slipNo) < TYPO_LIMIT) maxNo = Math.max(maxNo, Number(slipNo));
    if (await em.getRepository(IssueReturn).exist({ where: { siteId: site.id, slipNo: Number(slipNo) } })) continue;
    const h = lines[0];
    const d = date(h.RETURN_DATE);
    if (!d) { warnings.push(`Return slip ${slipNo}: no valid date, skipped`); continue; }
    const docLines: IssueReturnLine[] = [];
    for (const [i, r] of lines.entries()) {
      const item = await m.item(r.ITEM_CODE, r.ITEM_DESCRIPTION, r.UNIT);
      docLines.push(em.getRepository(IssueReturnLine).create({
        lineNo: i + 1, itemId: item.id ?? null, itemCode: item.code, itemDescription: str(r.ITEM_DESCRIPTION, 300) ?? item.description,
        make: str(r.MAKE, 80), unit: str(r.UNIT, 20) ?? item.unit, qtyReturned: num(r.QTY_RETURNED), qtyAccepted: num(r.QTY_ACCEPTED),
        materialHead: str(r.MATERIAL_HEAD, 80), usedFor: str(r.USED_FOR, 200), rate: num(r.RATE), amount: num(r.AMOUNT),
        gstPct: num(r.GST), totalAmount: num(r.TOTALAMOUNT),
      }));
    }
    const ret = em.getRepository(IssueReturn).create({
      siteId: site.id, slipNo: Number(slipNo), date: d, location: str(h.LOCATION, 120), towerName: str(h.TOWER_NAME, 80),
      area: str(h.AREA, 80), returnType: str(h.RETURN_TYPE, 40) ?? 'FREE ISSUE RETURN', requestedBy: str(h.REQUESTED_BY, 120),
      contractorName: str(h.PC_NAME, 200), receiverName: str(h.RECEIVER_NAME, 120), vehicleMachineNo: str(h.VEHICLEMACHINENO, 40),
      remarks: str(h.REMARKS, 1000), createdBy: str(h.ENTRY_MADE_BY, 60) ?? 'IMPORT', lines: docLines,
    });
    if (!DRY) await em.getRepository(IssueReturn).save(ret);
    bump('issue returns'); bump('issue return lines', docLines.length);
  }
  await bumpCounter(em, site.id, 'ISSUE_RETURN', maxNo);
}

async function importMaterialOut(em: EntityManager, site: Site, m: Masters, file: string) {
  const rows = (await readSheet(file, 'MON')).filter((r) => !isTemplateRow(r));
  numberOrphans(rows, 'MON_NO', 'MON rows');
  const groups = groupBy(rows, (r) => int(r.MON_NO), 'MON rows');
  warnMixedDates(groups, 'DATE', 'MON');
  let maxNo = 0;
  for (const [monNo, lines] of groups) {
    if (Number(monNo) < TYPO_LIMIT) maxNo = Math.max(maxNo, Number(monNo));
    if (await em.getRepository(MaterialOut).exist({ where: { siteId: site.id, monNo: Number(monNo) } })) continue;
    const h = lines[0];
    const d = date(h.DATE);
    if (!d) { warnings.push(`MON ${monNo}: no valid date, skipped`); continue; }
    const docLines: MaterialOutLine[] = [];
    for (const [i, r] of lines.entries()) {
      const item = await m.item(r.ITEM_CODE, r.ITEM_DESCRIPTION, r.UNIT);
      const qty = num(r.ACCEPTED_QTY);
      docLines.push(em.getRepository(MaterialOutLine).create({
        lineNo: i + 1, itemId: item.id ?? null, itemCode: item.code, itemDescription: str(r.ITEM_DESCRIPTION, 300) ?? item.description,
        hsnCode: str(r.HSN_CODE, 20), make: str(r.MAKE, 80), size: str(r.SIZE, 80), unit: str(r.UNIT, 20) ?? item.unit,
        qty, stockQty: toStockQty(qty, item.conversion1, item.conversion2), rate: num(r.RATE), discountPct: num(r.DISCOUNT),
        amount: num(r.AMOUNT), cgstRate: num(r.CGST_TAX_RATE), cgstAmount: num(r.CGST_AMOUNT), sgstRate: num(r.SGST_TAX_RATE),
        sgstAmount: num(r.SGST_AMOUNT), igstRate: num(r.IGST_TAX_RATE), igstAmount: num(r.IGST_AMOUNT), lineTotal: num(r.INVOICE_AMOUNT),
        materialHead: str(r.MATERIAL_HEAD, 80),
      }));
    }
    const mon = em.getRepository(MaterialOut).create({
      siteId: site.id, monNo: Number(monNo), date: d, gatePassNo: str(h.GATE_PASS_NO, 40), partyName: str(h.PARTY_NAME, 200) ?? 'UNKNOWN',
      partyGstin: str(h.PARTY_GST_NO, 15), outType: str(h.RECEIPT_TYPE, 20) ?? 'RETURN',
      gstType: num(h.IGST_TAX_RATE) > 0 ? 'IGST' : 'CGST_SGST', challanNo: str(h.CHALLAN_NO, 60), challanDate: date(h.CHALLAN_DATE),
      invoiceNo: str(h.INVOICE_NO, 60), invoiceDate: date(h.INVOICE_DATE), weighSlipNo: str(h.WEIGH_SLIP_NO, 40),
      transportationMode: str(h.TRANSPORTATION_MODE, 40), transporterName: str(h.TRANSPORTER_NAME, 120), transporterGstin: str(h.TRANSPORTER_GSTNO, 15),
      lrGrNo: str(h.LR_GR_NO, 40), lrGrDate: date(h.LRGR_DATE), vehicleNo: str(h.VEHICLE_NO, 20), grossWeight: num(h.GROSS_WEIGHT),
      tareWeight: num(h.TARE_WEIGHT), netWeight: num(h.NET_WEIGHT), ewayBillNo: str(h.EWAYBILL_NO, 40), operatorName: str(h.OPERATOR_NAME, 120),
      remarks: str(h.REMARKS, 1000), totalAmount: lines.reduce((s, r) => s + num(r.INVOICE_AMOUNT), 0),
      createdBy: str(h.ENTRY_MADE_BY, 60) ?? 'IMPORT', lines: docLines,
    });
    if (!DRY) await em.getRepository(MaterialOut).save(mon);
    bump('material out notes'); bump('material out lines', docLines.length);
  }
  await bumpCounter(em, site.id, 'MATERIAL_OUT', maxNo);
}

async function importSiteMasters(em: EntityManager, site: Site, file: string) {
  for (const r of await readSheet(file, 'STAFF')) {
    const name = str(r.STAFF_NAME, 120);
    if (!name || (await em.getRepository(Staff).exist({ where: { siteId: site.id, name } }))) continue;
    if (!DRY) await em.getRepository(Staff).save({ siteId: site.id, name, designation: str(r.DESIGNATION, 80), scopeOfWork: str(r.SCOPE_OF_WORK), isActive: str(r.ACTIVE, 5) !== 'NO' });
    bump('staff');
  }
  for (const r of await readSheet(file, 'PCNAME')) {
    const name = str(r.PC_NAME, 200);
    if (!name || (await em.getRepository(Contractor).exist({ where: { siteId: site.id, name } }))) continue;
    if (!DRY) {
      await em.getRepository(Contractor).save({
        siteId: site.id, name, code: str(r.PC_CODE, 40), address: str(r.PC_ADDRESS, 500), gstinOrPan: str(r.PC_GSTNO_PAN_CARDNO, 20),
        ownerName: str(r.PC_OWNER_NAME, 120), ownerContactNo: str(r.PC_OWNER_CONTACT_NO, 40), authorisedPerson: str(r.PC_AUTHORISED_PERSON, 120),
        authorisedPersonContactNo: str(r.PC_AP_CONTACT_NO, 40), email: (r.PC_EMAIL as string) ?? null, isActive: str(r.ACTIVE, 5) !== 'NO',
      });
    }
    bump('contractors');
  }
  for (const r of await readSheet(file, 'VehicleDetails')) {
    const vehicleNo = r.MACHINE_VEHICLE_NO ? cleanVehicleNo(String(r.MACHINE_VEHICLE_NO)).slice(0, 40) : '';
    if (!vehicleNo || (await em.getRepository(Vehicle).exist({ where: { siteId: site.id, vehicleNo } }))) continue;
    if (!DRY) {
      await em.getRepository(Vehicle).save({
        siteId: site.id, vehicleNo, machineType: str(r.MACHINE_TYPE, 80), owner: str(r.OWNER, 120), rentalOrOwn: str(r.RENTAL_OWN, 20),
        dateIn: date(r.DATEIN), dateOut: date(r.DATEOUT), remarks: str(r.REMARKS, 1000),
      });
    }
    bump('vehicles');
  }
}

async function importRentals(em: EntityManager, site: Site, file: string) {
  if ((await em.getRepository(RentalTransaction).count({ where: { siteId: site.id } })) > 0) {
    warnings.push('Rentals already imported for this site; skipped');
    return;
  }
  for (const r of (await readSheet(file, 'Hire Shuttering')).filter((x) => !isTemplateRow(x))) {
    const d = date(r.RECEIVEDDATE);
    if (!d) continue;
    const qty = num(r.QTY);
    const transType = str(r.TRANSTYPE, 20) ?? (qty < 0 ? 'RETURNED' : 'RECEIVED');
    if (!DRY) {
      await em.getRepository(RentalTransaction).save({
        siteId: site.id, receivedDate: d, invoiceDate: date(r.INVOICEDATE), invoiceNo: str(r.INVOICENO, 60),
        vendorName: str(r.VENDORNAME, 200) ?? 'UNKNOWN', itemName: str(r.ITEMNAME, 200) ?? 'UNKNOWN', uom: str(r.UOM, 20) ?? 'NOS',
        qty: Math.abs(qty), qtyAccepted: Math.abs(num(r.QTY_ACCEPTED)), location: str(r.LOCATION, 120),
        rentPerMonthPerPiece: num(r.RENTPERMONTHPERPIECE), transType: transType.startsWith('RET') ? 'RETURNED' : 'RECEIVED',
        vehicleNo: str(r.VEHICLE_NO, 20), remarks: str(r.REMARKS, 1000), createdBy: 'IMPORT',
      });
    }
    bump('rental transactions');
  }
}

async function importIndents(em: EntityManager, site: Site, file: string) {
  const rows = await readSheet(file, 'IndentData');
  for (const [indentNo, lines] of groupBy(rows, (r) => str(r.INDENTNO, 20), 'indent rows')) {
    if (await em.getRepository(Indent).exist({ where: { siteId: site.id, indentNo: String(indentNo) } })) continue;
    const d = date(lines[0].INDENTDATE);
    if (!d) continue;
    const indent = em.getRepository(Indent).create({
      siteId: site.id, indentNo: String(indentNo), date: d, createdBy: 'IMPORT',
      lines: lines.map((r, i) => em.getRepository(IndentLine).create({
        lineNo: i + 1, itemCode: str(r.ITEMCODE, 40) ?? 'NA', itemName: str(r.ITEMNAME, 300) ?? '', unit: str(r.UNIT, 20) ?? 'NOS',
        cumReceipts: num(r.CUMRECEIPTS), cumIssues: num(r.CUMISSUES), balance: num(r.BALANCE), qtyRequired: num(r.QTYREQUIRED),
        weight: num(r.WEIGHT), consumable: str(r.CONSUMABLE, 5) !== 'NO', technicalSpecification: str(r.TECHNICALSPECIFICATION, 2000),
        approvedMake: str(r.APPROVEDMAKE), areaOfConsumption: str(r.AREAOFCONSUMPTION), boqItemNo: str(r.BOQITEMNO, 60),
        budgetRate: num(r.BUDGETRATE), remarks: str(r.REMARKS, 1000),
      })),
    });
    if (!DRY) await em.getRepository(Indent).save(indent);
    bump('indents');
    const n = Number(String(indentNo).replace(/\D/g, ''));
    if (n) await bumpCounter(em, site.id, 'INDENT', n);
  }
}

// ---------- main ----------
/** Thrown at the end of a dry run so that the transaction is rolled back. */
class DryRunEnd extends Error {}

async function main() {
  if (!SITE) {
    console.error('Usage: npm run import:excel -- --site "<SITE NAME>" [--dir <folder>] [--file-suffix "<legacy site name>"] [--itemmaster <file>] [--dry-run]');
    process.exit(1);
  }
  const f = (prefix: string) => path.join(DIR, `${prefix}_${SUFFIX}.xlsx`);
  console.log(`Importing site "${SITE}" from ${DIR} (files *_${SUFFIX}.xlsx)${DRY ? ' [DRY RUN]' : ''}`);
  await dataSource.initialize();
  await dataSource.transaction(async (em) => {
    const masters = new Masters(em);
    await masters.load();
    if (ITEMMASTER) await importItemMaster(em, path.resolve(ITEMMASTER), masters);

    const siteName = norm(SITE);
    let site = await em.getRepository(Site).findOneBy({ name: siteName });
    if (!site) {
      site = em.getRepository(Site).create({ name: siteName });
      if (!DRY) site = await em.getRepository(Site).save(site);
      warnings.push(`Site "${siteName}" did not exist and was created - set its state code in the app.`);
    }

    await importSiteMasters(em, site, f('STAFF_PC_name'));
    await importReceipts(em, site, masters, f('MRN'));
    await importMaterialOut(em, site, masters, f('MON'));
    await importIssues(em, site, masters, f('ISSUES'));
    await importIssueReturns(em, site, masters, f('ISSUE_RETURN'));
    await importRentals(em, site, f('Hire Scaffoldings'));
    await importIndents(em, site, f('INDENT'));
    if (DRY) throw new DryRunEnd();
  }).catch((e) => {
    if (!(e instanceof DryRunEnd)) throw e;
  });
  await dataSource.destroy();
  console.log('\nImported:');
  for (const [k, v] of Object.entries(summary)) console.log(`  ${k.padEnd(34)} ${v}`);
  if (warnings.length) {
    console.log(`\nWarnings (${warnings.length}):`);
    for (const w of warnings.slice(0, 50)) console.log('  - ' + w);
    if (warnings.length > 50) console.log(`  ... ${warnings.length - 50} more`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

