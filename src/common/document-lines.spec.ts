import { matchSavedLines } from './document-lines';

describe('matchSavedLines', () => {
  const saved = [{ id: 1 }, { id: 2 }];
  it('accepts saved lines, removed lines and new lines', () => {
    expect(matchSavedLines(saved, [{ id: 2 }, {}], 'MRN').get(2)).toBe(saved[1]);
  });
  it('rejects unknown and repeated ids', () => {
    expect(() => matchSavedLines(saved, [{ id: 9 }], 'MRN')).toThrow(
      'This MRN was changed by someone else',
    );
    expect(() => matchSavedLines(saved, [{ id: 1 }, { id: 1 }], 'MRN')).toThrow();
    expect(() => matchSavedLines([], [{ id: 1 }], 'MRN')).toThrow();
  });
});
