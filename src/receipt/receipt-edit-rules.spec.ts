import { lockedMrnChanges } from './receipt-edit-rules';
import { Receipt } from './entity/receipt.entity';

const mrn = (patch: object = {}) =>
  ({
    date: '2025-05-20',
    supplierName: 'ACME',
    supplierGstin: null,
    gateEntryNo: '1',
    poNo: 'P1',
    challanNo: 'C1',
    challanDate: null,
    invoiceNo: 'I1',
    lines: [
      { id: 1, itemCode: 'A', acceptedQty: 5, rate: 10 },
      { id: 2, itemCode: 'B', acceptedQty: 1, rate: 3 },
    ],
    ...patch,
  }) as unknown as Receipt;
const lines = (...line: object[]) => ({ lines: line }) as never;
const same = [
  { id: 1, itemCode: 'a', acceptedQty: 5, rate: 10 },
  { id: 2, itemCode: 'B', acceptedQty: 1, rate: 3 },
];

describe('lockedMrnChanges (USER editing an MRN)', () => {
  it('allows invoice details and rates', () => {
    expect(
      lockedMrnChanges(mrn(), mrn({ invoiceNo: 'I2' }), lines({ ...same[0], rate: 12 }, same[1])),
    ).toEqual([]);
  });
  it('reports every locked header field', () => {
    const next = mrn({
      date: '2025-05-21',
      supplierName: 'X',
      supplierGstin: 'CASH',
      gateEntryNo: null,
      poNo: null,
      challanNo: 'C2',
      challanDate: '2025-05-20',
    });
    expect(lockedMrnChanges(mrn(), next, lines(...same))).toHaveLength(7);
  });
  it('reports added, removed and swapped items and accepted qty', () => {
    expect(
      lockedMrnChanges(mrn(), mrn(), lines(...same, { itemCode: 'C', acceptedQty: 1 })),
    ).toEqual(['adding items']);
    expect(lockedMrnChanges(mrn(), mrn(), lines(same[0]))).toEqual(['removing items']);
    expect(lockedMrnChanges(mrn(), mrn(), lines({ ...same[0], itemCode: 'Z' }, same[1]))).toEqual([
      'item code',
    ]);
    expect(lockedMrnChanges(mrn(), mrn(), lines({ ...same[0], acceptedQty: 4 }, same[1]))).toEqual([
      'accepted qty',
    ]);
  });
});
