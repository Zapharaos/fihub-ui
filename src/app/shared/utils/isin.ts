/** ISIN format: 2 letters (country), 9 alphanumerics, 1 check digit. */
export const ISIN_REGEX = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/;

/**
 * Validates an ISIN (format and Luhn check digit), e.g. "US0378331005".
 */
export function isValidIsin(value: string | null | undefined): boolean {
  if (!value) {
    return false;
  }
  const isin = value.trim().toUpperCase();
  if (!ISIN_REGEX.test(isin)) {
    return false;
  }
  // Convert letters to numbers (A=10 ... Z=35)
  const digits = isin.split('').map(c => (/[A-Z]/.test(c) ? String(c.charCodeAt(0) - 55) : c)).join('');
  // Luhn algorithm
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = Number(digits[i]);
    if (double) {
      n *= 2;
      if (n > 9) {
        n -= 9;
      }
    }
    sum += n;
    double = !double;
  }
  return sum % 10 === 0;
}
