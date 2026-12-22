import { Workbook } from 'exceljs';
import { startApp } from './setup-e2e';

type App = Awaited<ReturnType<typeof startApp>>;
type Client = Awaited<ReturnType<App['login']>>;

let app: App, admin: Client, keeper: Client, buyer: Client, viewer: Client;

beforeAll(async () => {
  app = await startApp();
  [admin, keeper, buyer, viewer] = await Promise.all(['admin', 'keeper', 'buyer', 'viewer'].map((u) => app.login(u)));
}, 60_000);
afterAll(() => app?.stop(), 30_000);

const balance = async (code: string) => (await keeper.get(`/stock/item/${code}`)).body.balance;

describe('login and roles', () => {
  it('locks a USER to the own site and rejects bad passwords', async () => {
    expect((await app.call(null, 'POST', '/auth/login', { username: 'keeper', password: 'secret1', siteId: 2 })).status).toBe(403);
    expect((await app.call(null, 'POST', '/auth/login', { username: 'keeper', password: 'nope', siteId: 1 })).status).toBe(401);
    expect((await app.call(null, 'GET', '/receipts')).status).toBe(401);
  });
  it('keeps every group inside its rights', async () => {
    expect((await viewer.post('/receipts', {})).status).toBe(403);
    expect((await viewer.post('/material-out', {})).status).toBe(403);
    expect((await keeper.get('/purchase-orders')).status).toBe(403);
    expect((await keeper.get('/reports/rate-ledger?item=CEM1&from=2026-01-01&to=2026-12-31')).status).toBe(403);
    expect((await keeper.get('/audit')).status).toBe(403);
    expect((await keeper.get('/users')).status).toBe(403);
    expect((await buyer.post('/items', {})).status).toBe(403);
  });
});

describe('receipts, issues, returns and stock', () => {
  const mrn = { date: '2026-04-10', supplierId: 1, invoiceNo: 'A-1', lines: [{ itemCode: 'CEM1', invoiceQty: 100, acceptedQty: 100, rate: 300 }] };

  it('numbers MRNs, splits GST for the same state and refuses a duplicate bill', async () => {
    const r = await keeper.post('/receipts', mrn);
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ rvNo: 1, gstType: 'CGST_SGST', grossAmount: 35400 });
    expect((await keeper.post('/receipts', mrn)).status).toBe(409);
    const igst = await keeper.post('/receipts', { ...mrn, supplierId: 2, date: '2026-05-05', lines: [{ itemCode: 'CEM1', invoiceQty: 50, acceptedQty: 50, rate: 330 }] });
    expect(igst.body).toMatchObject({ rvNo: 2, gstType: 'IGST' });
    expect(await balance('CEM1')).toBe(150);
  });

  it('gives different numbers to receipts saved at the same moment', async () => {
    const all = await Promise.all([1, 2, 3, 4, 5].map((i) => keeper.post('/receipts', { ...mrn, invoiceNo: `P-${i}`, lines: [{ ...mrn.lines[0], itemCode: 'STL1' }] })));
    expect(new Set(all.map((r) => r.body.rvNo)).size).toBe(5);
  });

  it('limits a USER on a saved MRN; ids protect against an outdated screen', async () => {
    const { body } = await keeper.get('/receipts/1');
    const dto = { ...mrn, lines: [{ ...mrn.lines[0], id: body.lines[0].id }] };
    expect((await keeper.put('/receipts/1', { ...dto, date: '2026-04-11' })).status).toBe(403);
    expect((await admin.put('/receipts/1', { ...dto, remarks: 'checked' })).status).toBe(200);
    expect((await admin.put('/receipts/1', dto)).status).toBe(409); // the lines have new ids now
  });

  it('issues reduce the stock, warn when short, and accepted returns come back', async () => {
    const slip = { date: '2026-05-10', issueType: 'FREE ISSUE', contractorName: 'ABC', requestedBy: 'RAM', towerName: 'T1', area: 'A' };
    const r = await keeper.post('/issues', { ...slip, slipNo: 500, lines: [{ itemCode: 'CEM1', qtyRequested: 40, qtyIssued: 40 }] });
    expect(r.status).toBe(201);
    expect(r.body.warnings).toEqual([]);
    expect(await balance('CEM1')).toBe(110);
    const short = await keeper.post('/issues', { ...slip, lines: [{ itemCode: 'DSL1', qtyRequested: 5, qtyIssued: 5 }] });
    expect(short.body.slipNo).toBe(501);
    expect(short.body.warnings).toHaveLength(1);
    const back = await keeper.post('/issue-returns', { ...slip, issueType: undefined, returnType: 'FREE RETURN', lines: [{ itemCode: 'CEM1', qtyReturned: 6, qtyAccepted: 4 }] });
    expect(back.status).toBe(201);
    expect(await balance('CEM1')).toBe(114);
  });

  it('never shows one site the documents of another', async () => {
    const siteB = await app.login('admin', 2);
    expect((await siteB.get('/receipts/1')).status).toBe(404);
    expect((await siteB.get('/receipts')).body.total).toBe(0);
    expect((await siteB.post('/receipts', { ...mrn, siteId: 1 })).status).toBe(400); // siteId in the body is refused
  });
});

describe('material out (MON)', () => {
  const mon = { date: '2026-05-12', partyName: 'Site B', challanNo: 'C1', invoiceNo: 'I1', lines: [{ itemCode: 'CEM1', qty: 14, rate: 300 }] };
  it('goes to another site as a TRANSFER, reduces the stock and is not entered twice', async () => {
    const r = await keeper.post('/material-out', mon);
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ monNo: 1, outType: 'TRANSFER', gstType: 'IGST', totalAmount: 4956 });
    expect(await balance('CEM1')).toBe(100);
    expect((await keeper.post('/material-out', mon)).status).toBe(409);
    expect((await keeper.post('/material-out', { ...mon, invoiceNo: 'I2', partyName: 'NOBODY' })).status).toBe(400);
    expect((await keeper.post('/material-out', { ...mon, invoiceNo: 'I3', lines: [{ itemCode: 'CEM1', qty: 1, rate: 0 }] })).status).toBe(400);
    const { lines } = (await keeper.get('/material-out/1')).body;
    const line = { id: lines[0].id, itemCode: 'CEM1', qty: 14, rate: 300 };
    expect((await keeper.put('/material-out/1', { ...mon, lines: [{ ...line, qty: 10 }] })).status).toBe(403);
    expect((await keeper.put('/material-out/1', { ...mon, invoiceNo: 'I9', lines: [line] })).body).toMatchObject({ invoiceNo: 'I9', totalAmount: 4956 });
  });
});

describe('rentals', () => {
  it('counts rent per day between movements and shows what is on hire', async () => {
    const e = { vendorName: 'Jai Timber', invoiceNo: '1', invoiceDate: '2026-04-01', itemName: 'prop', uom: 'nos' };
    expect((await keeper.post('/rentals', { ...e, transType: 'RECEIVED', receivedDate: '2026-04-01', qty: 100, rentPerMonthPerPiece: 30 })).status).toBe(201);
    expect((await keeper.post('/rentals', { ...e, transType: 'RETURNED', receivedDate: '2026-04-21', qty: 40 })).body.warnings).toEqual([]);
    const rent = (await keeper.get('/reports/rent?from=2026-04-01&to=2026-04-30')).body;
    expect(rent.rows.map((r: any) => [r.days, r.qty, r.rent])).toEqual([[20, 100, 2000], [10, 60, 600]]);
    expect(rent.totals.rent).toBe(2600);
    expect((await keeper.get('/reports/on-hire?asOn=2026-04-30')).body.rows).toEqual([{ item: 'PROP', uom: 'NOS', c0: 60, total: 60 }]);
    const over = await keeper.post('/rentals', { ...e, transType: 'RETURNED', receivedDate: '2026-05-01', qty: 61 });
    expect(over.body.warnings).toHaveLength(1);
    expect((await keeper.del(`/rentals/${over.body.id}`)).status).toBe(403);
    expect((await admin.del(`/rentals/${over.body.id}`)).status).toBe(200);
  });
});

describe('indents and purchase orders', () => {
  const po = {
    orderType: 'PURCHASE ORDER', poDate: '2026-06-01', deliveryDate: '2026-06-10', supplierId: 1, siteContactPerson: 'Ram', siteContactNo: '99999',
    indentNo: 'IND-0001', indentApprovedBy: 'PM', terms: ['Payment Terms : 30 days', 'Freight Terms: Extra'], items: [{ itemCode: 'CEM1', orderQty: 10, rate: 100, discountPct: 5 }],
  };
  let id: number;

  it('keeps the stock position on the indent', async () => {
    const r = await keeper.post('/indents', { date: '2026-05-20', lines: [{ itemCode: 'CEM1', qtyRequired: 10 }] });
    expect(r.body).toMatchObject({ indentNo: 'IND-0001', status: 'OPEN', lines: [{ cumReceipts: 154, cumIssues: 54, balance: 100, consumable: false }] });
    expect((await keeper.post('/indents', { date: '2026-05-20', lines: [{ itemCode: 'CEM1', qtyRequired: 1 }, { itemCode: 'cem1', qtyRequired: 1 }] })).status).toBe(400);
  });

  it('orders the indent, with totals in words', async () => {
    const r = await buyer.post('/purchase-orders', po);
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({
      poNo: 'PO-2026-001', revNo: 0, gstType: 'CGST_SGST', siteGstin: '06AAAAA1234A1Z5', totals: { basic: 950, cgst: 85.5, sgst: 85.5, igst: 0, total: 1121 },
      amountInWords: 'One Thousand One Hundred Twenty One Rupees Only',
    });
    id = r.body.id;
    expect((await keeper.get('/indents/IND-0001')).body.status).toBe('ORDERED');
    expect((await buyer.post('/purchase-orders', { ...po, deliveryDate: po.poDate })).status).toBe(400);
    expect((await buyer.post('/purchase-orders', { ...po, number: 1, orderType: 'WORK ORDER' })).status).toBe(409);
    expect((await buyer.post('/purchase-orders', { ...po, number: 7, indentNo: 'VERBAL' })).body.poNo).toBe('PO-2026-007');
    expect((await buyer.post('/purchase-orders', { ...po, indentNo: 'VERBAL' })).body.poNo).toBe('PO-2026-008');
  });

  it('keeps every revision and frees the indent on cancel', async () => {
    const edit = await buyer.put(`/purchase-orders/${id}`, { ...po, revNo: 0, terms: ['Only one'], items: [{ ...po.items[0], orderQty: 20 }] });
    expect(edit.body).toMatchObject({ revNo: 1, totalAmount: 2242, terms: ['Only one'] });
    expect((await buyer.put(`/purchase-orders/${id}`, { ...po, revNo: 0 })).status).toBe(409);
    expect((await buyer.get(`/purchase-orders/${id}/revisions`)).body.map((r: any) => [r.revNo, r.totalAmount])).toEqual([[1, 2242], [0, 1121]]);
    expect((await buyer.get(`/purchase-orders/${id}/revisions/0`)).body).toMatchObject({ revNo: 0, totals: { total: 1121 }, terms: po.terms });
    const otherSite = await app.login('buyer', 2);
    expect((await otherSite.put(`/purchase-orders/${id}`, po)).status).toBe(403);
    expect((await otherSite.get('/purchase-orders')).body.total).toBe(0);
    expect((await otherSite.get('/purchase-orders?scope=all')).body.total).toBe(3);
    expect((await buyer.post(`/purchase-orders/${id}/cancel`, { reason: 'Not needed' })).body.isCancelled).toBe(true);
    expect((await keeper.get('/indents/IND-0001')).body.status).toBe('OPEN');
    expect((await buyer.put(`/purchase-orders/${id}`, { ...po, revNo: 1 })).status).toBe(409);
  });
});

describe('reports', () => {
  it('monthly stock statement agrees with the stock', async () => {
    const r = (await viewer.get('/reports/monthly-stock?month=2026-05')).body;
    expect(r.rows.find((x: any) => x.itemCode === 'CEM1')).toMatchObject({
      prevQty: 100, prevAmount: 30000, monthQty: 50, monthAmount: 16500, totalQty: 150, issued: 40, materialOut: 14, returned: 4, theoretical: 100, avgRate: 310,
    });
  });
  it('every report answers, and as Excel too', async () => {
    const range = 'from=2026-04-01&to=2026-06-30';
    for (const url of ['monthly-stock?month=2026-05', `vendor-ledger?supplier=local traders&${range}`, 'cumulative-receipt?month=2026-05', `contractor-ledger?${range}`,
      `contractor-detail?contractor=ABC&${range}`, `contractor-monthly?${range}`, 'diesel?month=2026-05', `rent?${range}`, 'on-hire', 'stock', `item-ledger?item=CEM1&${range}`, `rate-ledger?item=CEM1&${range}`]) {
      const json = await admin.get(`/reports/${url}`);
      expect([url, json.status]).toEqual([url, 200]);
      expect([url, json.body.rows.length > 0]).toEqual([url, true]);
      const xlsx = await admin.get(`/reports/${url}${url.includes('?') ? '&' : '?'}format=xlsx`);
      const wb = new Workbook();
      await wb.xlsx.load(xlsx.raw as never);
      expect(wb.worksheets[0].getCell('A2').value).toBe(json.body.title);
      expect(wb.worksheets[0].getRow(5).actualCellCount).toBeGreaterThan(1);
    }
    expect((await admin.get('/reports/nonsense')).status).toBe(404);
    expect((await admin.get('/reports/vendor-ledger?from=2026-04-01&to=2026-06-30')).status).toBe(400);
  });
});

describe('masters, users, attachments and audit', () => {
  it('protects item codes and unique names', async () => {
    const item = { code: 'NEW1', description: 'NEW', unit: 'NOS' };
    const { body } = await admin.post('/items', item);
    expect((await admin.patch(`/items/${body.id}`, { ...item, code: 'NEW2' })).status).toBe(409);
    expect((await admin.patch(`/items/${body.id}`, { ...item, gstRate: 5 })).body.gstRate).toBe(5);
    expect((await admin.patch('/suppliers/1', { name: 'DELHI TRADERS', type: 'SUPPLIER' })).status).toBe(409);
    expect((await admin.patch('/suppliers/1', { name: 'LOCAL TRADERS', type: 'SUPPLIER', gstin: 'WRONG' })).status).toBe(400);
    expect((await admin.post('/items', { ...item, code: 'LONG', unit: 'X'.repeat(50) })).status).toBe(400);
  });
  it('site masters: add, rename clash, deactivate', async () => {
    const { body } = await keeper.post('/contractors', { name: 'abc  works' });
    expect(body.name).toBe('ABC WORKS');
    expect((await keeper.post('/contractors', { name: 'ABC WORKS' })).status).toBe(409);
    expect((await keeper.patch(`/contractors/${body.id}`, { name: 'ABC WORKS', isActive: false })).status).toBe(200);
    expect((await keeper.get('/contractors')).body).toEqual([]);
    expect((await keeper.get('/contractors?all=1')).body).toHaveLength(1);
    expect((await (await app.login('admin', 2)).patch(`/contractors/${body.id}`, { name: 'X Y' })).status).toBe(404);
  });
  it('users: change password, deactivate at once', async () => {
    const { body } = await admin.post('/users', { username: 'temp', password: 'secret1', role: 'USER', siteId: 1 });
    expect(body.passwordHash).toBeUndefined();
    const temp = await app.login('temp');
    expect((await temp.post('/auth/change-password', { currentPassword: 'wrong', newPassword: 'secret2' })).status).toBe(400);
    expect((await temp.post('/auth/change-password', { currentPassword: 'secret1', newPassword: 'secret2' })).status).toBe(200);
    expect((await (await app.login('temp', 1, 'secret2')).get('/auth/me')).body.username).toBe('temp');
    await admin.patch(`/users/${body.id}`, { isActive: false });
    expect((await temp.get('/auth/me')).status).toBe(401);
    expect((await admin.patch('/users/1', { isActive: false })).status).toBe(400);
  });
  it('attachments: only real PDFs and images, only of the own site', async () => {
    const form = (content: string, name: string) => { const f = new FormData(); f.append('file', new Blob([content]), name); return f; };
    const url = '/attachments?entity=receipt&entityId=1';
    expect((await keeper.post(url, form('<script>', 'bill.pdf'))).status).toBe(400);
    const { status, body } = await keeper.post(url, form('%PDF-1.4 test', 'बिल 1.pdf'));
    expect(status).toBe(201);
    expect(body).toMatchObject({ fileName: 'बिल 1.pdf' });
    expect(body.storagePath).toBeUndefined();
    const file = await viewer.get(`/attachments/${body.id}/file`);
    expect(file.raw.toString()).toBe('%PDF-1.4 test');
    expect((await viewer.post(url, form('%PDF-1.4', 'x.pdf'))).status).toBe(403);
    expect((await (await app.login('admin', 2)).get(`/attachments/${body.id}/file`)).status).toBe(404);
    expect((await keeper.get('/attachments?entity=app_user&entityId=1')).status).toBe(400);
    expect((await keeper.del(`/attachments/${body.id}`)).status).toBe(403);
    expect((await admin.del(`/attachments/${body.id}`)).status).toBe(200);
  });
  it('writes the change log, without passwords', async () => {
    const log = await admin.get('/audit?entity=receipt&action=UPDATE');
    expect(log.body.total).toBe(1);
    expect((await admin.get(`/audit/${log.body.items[0].id}`)).body.before.rvNo).toBe(1);
    const users = await app.ds.query(`SELECT COALESCE(before::text, '') || COALESCE(after::text, '') AS t FROM audit_log WHERE entity = 'user'`);
    expect(users.some((u: { t: string }) => /secret|\$2/.test(u.t))).toBe(false);
  });
});
