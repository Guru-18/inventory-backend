import { amountInWords } from './amount-words';

describe('amountInWords (Module3.bas ConvertToWords)', () => {
  it.each([
    [0, 'Zero Rupees Only'],
    [15, 'Fifteen Rupees Only'],
    [100, 'One Hundred Rupees Only'],
    [1234.5, 'One Thousand Two Hundred Thirty Four Rupees and Fifty Paise Only'],
    [100000, 'One Lakh Rupees Only'],
    [
      12345678.09,
      'One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Rupees and Nine Paise Only',
    ],
    [1250000000, 'One Hundred Twenty Five Crore Rupees Only'],
    [1.999, 'Two Rupees Only'],
  ])('%p', (value, words) => expect(amountInWords(value)).toBe(words));
});
