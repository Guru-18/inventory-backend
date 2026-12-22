import { rentStatement } from './rental-calc';

const mv = (date: string, qty: number, rent = 30, transType = 'RECEIVED') => ({
  date,
  qty,
  rentPerMonthPerPiece: rent,
  transType,
});

describe('rentStatement (RentalPartywise.frm)', () => {
  it('charges the opening quantity for every day when nothing moved', () => {
    const result = rentStatement([mv('2025-04-10', 100)], '2025-05-01', '2025-05-31');
    expect(result).toMatchObject({ openingQty: 100, closingQty: 100, totalRent: 3100 }); // 100 pcs x 1/day x 31 days
  });

  it('cuts the period at each movement', () => {
    const result = rentStatement(
      [mv('2025-04-10', 100), mv('2025-05-11', 50), mv('2025-05-21', 30, 0, 'RETURNED')],
      '2025-05-01',
      '2025-05-31',
    );
    expect(
      result.stretches.map((stretch) => [
        stretch.from,
        stretch.to,
        stretch.days,
        stretch.qty,
        stretch.rent,
      ]),
    ).toEqual([
      ['2025-05-01', '2025-05-10', 10, 100, 1000],
      ['2025-05-11', '2025-05-20', 10, 150, 1500],
      ['2025-05-21', '2025-05-31', 11, 120, 1320],
    ]);
    expect(result).toMatchObject({ openingQty: 100, closingQty: 120, totalRent: 3820 });
  });

  it('uses the new rate from the movement that brings it', () => {
    const result = rentStatement(
      [mv('2025-05-01', 10, 30), mv('2025-05-06', 10, 60)],
      '2025-05-01',
      '2025-05-10',
    );
    expect(result.stretches.map((stretch) => stretch.rent)).toEqual([50, 200]);
  });

  it('ignores movements after the period and has no rent before the first receipt', () => {
    const result = rentStatement(
      [mv('2025-05-30', 10), mv('2025-06-02', 99)],
      '2025-05-01',
      '2025-05-31',
    );
    expect(result).toMatchObject({ openingQty: 0, closingQty: 10, totalRent: 20 });
  });
});
