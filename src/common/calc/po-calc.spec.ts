import { calcPoLine, poNumber, poTotals } from './po-calc';

describe('purchase order maths', () => {
  it('takes the discount off the rate and adds GST', () => {
    expect(calcPoLine({ orderQty: 10, rate: 100, discountPct: 5, gstPct: 18 })).toEqual({
      amount: 950,
      gstAmount: 171,
    });
  });
  it('splits GST in two halves that add up, or keeps it as IGST', () => {
    const items = [{ amount: 100, gstAmount: 18.01 }];
    const totals = poTotals(items, 'CGST_SGST');
    expect(totals.cgst + totals.sgst).toBeCloseTo(18.01, 2);
    expect(totals).toMatchObject({ igst: 0, total: 118.01 });
    expect(poTotals(items, 'IGST')).toMatchObject({ cgst: 0, sgst: 0, igst: 18.01 });
  });
  it('numbers by order type', () => {
    expect(poNumber('WORK ORDER', '2026', 7)).toBe('WO-2026-007');
  });
});
