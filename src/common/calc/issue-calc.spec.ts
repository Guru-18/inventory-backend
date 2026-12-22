import { calcIssueLine, isChargeable, stockShortages } from './issue-calc';

describe('issue-calc', () => {
  it('recognises chargeable issue types', () => {
    expect(['CHARGEABLE ISSUE', 'chargable issue'].every(isChargeable)).toBe(true);
    expect(['FREE ISSUE', 'RETURNABLE', 'NON CHARGEABLE'].some(isChargeable)).toBe(false);
  });
  it('calculates amount, GST and debit with handling charge', () => {
    expect(calcIssueLine({ qtyIssued: 10, rate: 12.5, gstPct: 18, handlingCharge: 5 })).toEqual({ amount: 125, totalAmount: 147.5, totalDebitAmount: 152.5 });
    expect(calcIssueLine({ qtyIssued: 3, rate: 0, gstPct: 0, handlingCharge: 0 }).totalDebitAmount).toBe(0);
  });
  it('adds up repeated items before comparing with stock', () => {
    const lines = [{ itemCode: 'A', qtyIssued: 6 }, { itemCode: 'A', qtyIssued: 6 }, { itemCode: 'B', qtyIssued: 1 }];
    expect(stockShortages(lines, new Map([['A', 10], ['B', 1]]))).toEqual([{ itemCode: 'A', qty: 12, available: 10 }]);
  });
});
