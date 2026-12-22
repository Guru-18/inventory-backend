/** Amount in words, Indian style (Module3.bas:372 ConvertToWords, :390 NumberToWordsIndian). */
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen',
  'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

export function numberToWordsIndian(n: number): string {
  for (const [size, name] of [[1e7, 'Crore'], [1e5, 'Lakh'], [1000, 'Thousand'], [100, 'Hundred']] as const) {
    if (n >= size) {
      const rest = n % size;
      return `${numberToWordsIndian(Math.floor(n / size))} ${name}${rest ? ` ${numberToWordsIndian(rest)}` : ''}`;
    }
  }
  if (n >= 20) return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`;
  return ONES[n];
}

export function amountInWords(amount: number): string {
  // Work in paise so that 1.999 becomes Two Rupees, not "One Rupees and One Hundred Paise".
  const paise = Math.round((amount + Number.EPSILON) * 100);
  const rupees = Math.floor(paise / 100), rest = paise % 100;
  return `${numberToWordsIndian(rupees) || 'Zero'} Rupees${rest ? ` and ${numberToWordsIndian(rest)} Paise` : ''} Only`;
}
