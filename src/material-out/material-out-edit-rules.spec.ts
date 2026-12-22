import { lockedMonChanges } from './material-out-edit-rules';
import { MaterialOut } from './entity/material-out.entity';

const mon = (changes: object = {}) =>
  ({
    date: '2025-05-01',
    partyName: 'ABC',
    partyGstin: null,
    gatePassNo: null,
    challanNo: '1',
    challanDate: null,
    invoiceNo: '5',
    lines: [{ id: 1, itemCode: 'A1', qty: 5 }],
    ...changes,
  }) as unknown as MaterialOut;
const line = (changes: object = {}) => ({ id: 1, itemCode: 'A1', qty: 5, rate: 9, ...changes });

describe('lockedMonChanges', () => {
  it('lets a USER change invoice details and the rate', () => {
    expect(
      lockedMonChanges(mon(), mon({ invoiceNo: '6' }), { lines: [line({ rate: 10 })] }),
    ).toEqual([]);
  });
  it('names what a USER may not change', () => {
    expect(
      lockedMonChanges(mon(), mon({ date: '2025-05-02', partyName: 'XYZ' }), {
        lines: [line({ qty: 4 })],
      }),
    ).toEqual(['date', 'party', 'qty']);
    expect(lockedMonChanges(mon(), mon(), { lines: [line({ id: undefined })] })).toEqual([
      'adding items',
      'removing items',
    ]);
  });
});
