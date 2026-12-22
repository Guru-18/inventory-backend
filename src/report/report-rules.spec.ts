import { crosstab, dieselRows, monthlyStockRow, monthRange, monthsBetween } from './report-rules';
import { makeReport } from './report.types';

describe('report rules', () => {
  it('month helpers', () => {
    expect(monthRange('2024-02')).toEqual({ first: '2024-02-01', last: '2024-02-29' });
    expect(monthsBetween('2025-11-15', '2026-02-01')).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
  });

  it('monthly stock statement: theoretical stock and average rate (MonthlyStockReport.frm)', () => {
    const base = { itemCode: 'A', itemDescription: 'CEMENT', unit: 'BAGS', materialHead: null };
    expect(
      monthlyStockRow({
        ...base,
        prevQty: 100,
        prevAmount: 30000,
        monthQty: 50,
        monthAmount: 16500,
        issued: 120,
        materialOut: 5,
        returned: 2,
      }),
    ).toMatchObject({
      totalQty: 150,
      totalAmount: 46500,
      monthRate: 330,
      avgRate: 310,
      theoretical: 27,
    });
    expect(
      monthlyStockRow({
        ...base,
        prevQty: 0,
        prevAmount: 0,
        monthQty: 0,
        monthAmount: 0,
        issued: 0,
        materialOut: 0,
        returned: 0,
      }),
    ).toBeNull();
  });

  it('diesel: running balance and a column per vehicle', () => {
    const { vehicles, rows } = dieselRows('2025-06', 10, [
      { date: '2025-06-01', qtyIn: 100, qtyOut: 0, party: 'IOCL', vehicle: null },
      { date: '2025-06-01', qtyIn: 0, qtyOut: 30, party: 'X', vehicle: 'JCB' },
      { date: '2025-06-03', qtyIn: 0, qtyOut: 5, party: 'X', vehicle: null },
    ]);
    expect(vehicles).toEqual(['JCB', 'NOT MENTIONED']);
    expect(rows).toHaveLength(30);
    expect(rows[0]).toMatchObject({
      opening: 10,
      received: 100,
      cumReceived: 110,
      v0: 30,
      issued: 30,
      balance: 80,
      party: 'IOCL',
    });
    expect(rows[2]).toMatchObject({ opening: 80, issued: 5, cumIssued: 35, balance: 75 });
  });

  it('crosstab and totals', () => {
    const rows = crosstab(
      [
        ['P', 'A', 1],
        ['P', 'B', 2],
        ['Q', 'A', 4],
      ] as [string, string, number][],
      (row) => ({ item: row[0] }),
      (row) => row[1],
      (row) => row[2],
      ['A', 'B'],
    );
    expect(rows).toEqual([
      { item: 'P', c0: 1, c1: 2, total: 3 },
      { item: 'Q', c0: 4, total: 4 },
    ]);
    const report = makeReport({
      title: '',
      subtitle: '',
      columns: [
        { key: 'item', label: '' },
        { key: 'total', label: '', type: 'qty', total: true },
      ],
      rows,
    });
    expect(report.totals).toEqual({ total: 7 });
  });
});
