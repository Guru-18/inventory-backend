import {
  billableQty,
  calcLine,
  cleanVehicleNo,
  decideGstType,
  inclusiveDays,
  isValidGstin,
  mrnLineKey,
  rentForPeriod,
  repeatedItems,
  sameLineInputs,
  toStockQty,
} from './receipt-calc';

describe('receipt-calc (rules ported from VBA)', () => {
  it('detects whether a line was changed in an edit', () => {
    const line = {
      itemCode: 'A',
      invoiceQty: 10,
      acceptedQty: 10,
      tolerancePct: 0,
      rate: 5.5,
      discountPct: 0,
      gstRatePct: 18,
    };
    expect(sameLineInputs(line, { ...line })).toBe(true);
    for (const patch of [
      { itemCode: 'B' },
      { invoiceQty: 11 },
      { acceptedQty: 9 },
      { tolerancePct: 1 },
      { rate: 5.5001 },
      { discountPct: 1 },
      { gstRatePct: 5 },
    ]) {
      expect(sameLineInputs(line, { ...line, ...patch })).toBe(false);
    }
  });

  it('allows repeated items only up to what the MRN already has', () => {
    expect(repeatedItems(['A', 'B'])).toEqual([]);
    expect(repeatedItems(['A', 'A'])).toEqual(['A']);
    expect(repeatedItems(['A', 'A', 'B'], ['A', 'A'])).toEqual([]);
    expect(repeatedItems(['A', 'A', 'A'], ['A', 'A'])).toEqual(['A']);
    expect(repeatedItems(['A', 'A', 'B', 'B'], ['A', 'A', 'B'])).toEqual(['B']);
  });

  it('allows the same item at different rates on an MRN', () => {
    const key = (itemCode: string, rate: number) => mrnLineKey({ itemCode, rate });
    expect(repeatedItems([key('A', 10), key('A', 12)])).toEqual([]);
    expect(repeatedItems([key('A', 10), key('A', 10.00001)])).toEqual(['A at rate 10']);
  });

  it('uses CGST+SGST when supplier state matches site state', () => {
    expect(decideGstType('06AAICR4940H1Z8', '06')).toBe('CGST_SGST');
    expect(decideGstType('07AAICR4940H1Z8', '6')).toBe('IGST');
    expect(decideGstType('CASH', '06')).toBe('CGST_SGST');
    expect(decideGstType('', '06')).toBe('IGST');
  });

  it('bills invoice qty when accepted qty is within tolerance', () => {
    expect(billableQty(100, 98, 2)).toBe(100);
    expect(billableQty(100, 97, 2)).toBe(97);
    expect(billableQty(100, 100, 0)).toBe(100);
  });

  it('calculates the Excel sample line (office container, IGST 18%)', () => {
    const result = calcLine({
      invoiceQty: 1,
      acceptedQty: 1,
      rate: 150000,
      gstRatePct: 18,
      gstType: 'IGST',
    });
    expect(result.amount).toBe(150000);
    expect(result.igstAmount).toBe(27000);
    expect(result.lineTotal).toBe(177000);
  });

  it('applies discount and splits GST', () => {
    const result = calcLine({
      invoiceQty: 10,
      acceptedQty: 10,
      rate: 100,
      discountPct: 10,
      gstRatePct: 18,
      gstType: 'CGST_SGST',
    });
    expect(result.amount).toBe(900);
    expect(result.cgstAmount).toBe(81);
    expect(result.sgstAmount).toBe(81);
    expect(result.lineTotal).toBe(1062);
  });

  it('converts to stock unit only when both factors are set', () => {
    expect(toStockQty(5, null, null)).toBe(5);
    expect(toStockQty(2, 1, 50)).toBe(100);
  });

  it('computes rent with a fixed 30-day month', () => {
    expect(inclusiveDays(new Date(2025, 3, 1), new Date(2025, 3, 30))).toBe(30);
    expect(rentForPeriod(300, 10, 30)).toBe(3000);
  });

  it('validates GSTIN and cleans vehicle numbers', () => {
    expect(isValidGstin('07AAUPK8803D1ZI')).toBe(true);
    expect(isValidGstin('99AAUPK8803D1ZI')).toBe(false);
    expect(isValidGstin('07AAUPK8803D1Z')).toBe(false);
    expect(cleanVehicleNo(' dl01ma-3796 ')).toBe('DL01MA3796');
  });
});
