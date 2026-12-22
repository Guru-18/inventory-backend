/** Amount in words, Indian style (Module3.bas:372 ConvertToWords, :390 NumberToWordsIndian). */
const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

/** Indian number groups, largest first. */
const GROUPS = [
  { size: 10000000, name: 'Crore' },
  { size: 100000, name: 'Lakh' },
  { size: 1000, name: 'Thousand' },
  { size: 100, name: 'Hundred' },
];

/** 150000 -> "One Lakh Fifty Thousand". Zero gives an empty text. */
export function numberToWordsIndian(value: number): string {
  for (const { size, name } of GROUPS) {
    if (value >= size) {
      // The function calls itself for the part before the group name and for the part after it.
      const howMany = numberToWordsIndian(Math.floor(value / size));
      const rest = value % size;
      return rest ? `${howMany} ${name} ${numberToWordsIndian(rest)}` : `${howMany} ${name}`;
    }
  }
  if (value >= 20) {
    const tens = TENS[Math.floor(value / 10)];
    const ones = value % 10;
    return ones ? `${tens} ${ONES[ones]}` : tens;
  }
  return ONES[value];
}

/** 1250.5 -> "One Thousand Two Hundred Fifty Rupees and Fifty Paise Only" */
export function amountInWords(amount: number): string {
  // Work in paise so that 1.999 becomes Two Rupees, not "One Rupees and One Hundred Paise".
  const totalPaise = Math.round((amount + Number.EPSILON) * 100);
  const rupees = Math.floor(totalPaise / 100);
  const paise = totalPaise % 100;

  const rupeesText = `${numberToWordsIndian(rupees) || 'Zero'} Rupees`;
  const paiseText = paise ? ` and ${numberToWordsIndian(paise)} Paise` : '';
  return `${rupeesText}${paiseText} Only`;
}
