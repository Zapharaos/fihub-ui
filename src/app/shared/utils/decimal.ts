/**
 * Helpers for decimal amounts exchanged with the API as strings ("19.5", "0.00012345").
 * Values are never converted to floating point numbers for storage or transport.
 */

/** Maximum number of decimals accepted (crypto assets). */
export const DECIMAL_MAX_SCALE = 18;

/** Positive decimal with "." separator, no exponent, up to 18 decimals. */
export const DECIMAL_REGEX = new RegExp(`^\\d+(\\.\\d{1,${DECIMAL_MAX_SCALE}})?$`);

/**
 * Normalizes a user input into an API decimal string, or returns null if it is not a valid decimal.
 * Accepts "," as decimal separator and ignores spaces, e.g. " 1 234,50 " -> "1234.50".
 */
export function normalizeDecimal(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  let str = String(value).trim().replace(/[\s\u00A0\u202F_]/g, '').replace(',', '.');
  if (str.startsWith('.')) {
    str = '0' + str;
  }
  if (!DECIMAL_REGEX.test(str)) {
    return null;
  }
  // Strip useless leading zeros on the integer part ("007.5" -> "7.5")
  return str.replace(/^0+(?=\d)/, '');
}

/** Whether the value is a valid (normalizable) decimal. */
export function isDecimal(value: unknown): boolean {
  return normalizeDecimal(value) !== null;
}

/** Whether the decimal string is strictly positive. */
export function isDecimalPositive(value: string): boolean {
  return /[1-9]/.test(value);
}

/** Number of decimals of a decimal string. */
export function decimalScale(value: string): number {
  const idx = value.indexOf('.');
  return idx === -1 ? 0 : value.length - idx - 1;
}

/** Default max number of significant digits displayed for unit prices (display only). */
export const DISPLAY_SIGNIFICANT_DIGITS = 8;

/**
 * Number of decimals to display so that at most `maxSignificant` significant digits are shown in the fractional part
 * of small numbers (0.8636363636 -> 8 decimals), and the integer part is never cut (12345.678912 -> 3 decimals).
 */
export function displayScale(normalized: string, maxSignificant: number): number {
  const scale = decimalScale(normalized);
  const [intPart, fracPart = ''] = normalized.replace('-', '').split('.');
  const intDigits = intPart.replace(/^0+/, '').length;
  const limit = intDigits > 0
    ? Math.max(maxSignificant - intDigits, 0)
    : (fracPart.match(/^0*/)?.[0].length ?? 0) + maxSignificant;
  return Math.min(scale, limit);
}

/**
 * Formats a decimal string according to the locale, without losing precision.
 * Negative values (computed amounts such as P&L) are supported.
 * When a currency is given, it is displayed with the amount (ISO 4217 codes through Intl, other tickers as suffix).
 * `maxSignificant` rounds unit prices for display (see displayScale); `maxDecimals` caps the decimals (e.g. 2 for
 * computed money amounts such as "3844.83972277").
 */
export function formatDecimal(value: string | null | undefined, locale: string, currency?: string | null,
                              maxSignificant?: number, maxDecimals?: number): string {
  if (value === null || value === undefined || value === '') {
    return '';
  }
  const raw = String(value).trim();
  const negative = raw.startsWith('-');
  const normalized = normalizeDecimal(negative ? raw.slice(1) : raw);
  if (normalized === null) {
    return String(value);
  }
  // Rounded for display only when maxSignificant / maxDecimals are given (Intl rounds the exact decimal string)
  let scale = maxSignificant ? displayScale(normalized, maxSignificant) : decimalScale(normalized);
  if (maxDecimals !== undefined) {
    scale = Math.min(scale, maxDecimals);
  }
  // Intl.NumberFormat formats numeric strings as exact decimals (no float conversion)
  const exact = (negative && /[1-9]/.test(normalized) ? '-' + normalized : normalized) as unknown as number;

  if (currency) {
    try {
      const defaultDigits = new Intl.NumberFormat(locale, {style: 'currency', currency}).resolvedOptions().maximumFractionDigits ?? 2;
      const minDigits = maxDecimals !== undefined ? Math.min(defaultDigits, maxDecimals) : defaultDigits;
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        minimumFractionDigits: minDigits,
        maximumFractionDigits: Math.max(scale, minDigits),
      }).format(exact);
    } catch {
      // Not an ISO 4217 code (e.g. USDT): fallback to the plain number followed by the ticker
      return `${formatPlain(exact, locale, scale)} ${currency}`;
    }
  }
  return formatPlain(exact, locale, scale);
}

function formatPlain(exact: number, locale: string, scale: number): string {
  return new Intl.NumberFormat(locale, {minimumFractionDigits: 0, maximumFractionDigits: Math.max(scale, 0)}).format(exact);
}

/**
 * Divides two decimal strings for display (e.g. a unit price from a total and a quantity), rounded to `scale`
 * decimals without trailing zeros. Returns null when an operand is invalid or the divisor is zero.
 */
export function divideDecimals(dividend: unknown, divisor: unknown, scale = 8): string | null {
  const a = normalizeDecimal(dividend);
  const b = normalizeDecimal(divisor);
  if (a === null || b === null || !isDecimalPositive(b)) {
    return null;
  }
  const toBig = (v: string) => {
    const [i, f = ''] = v.split('.');
    return {n: BigInt(i + f), s: f.length};
  };
  const x = toBig(a), y = toBig(b);
  // a / b = (x.n / 10^x.s) / (y.n / 10^y.s), scaled by 10^scale with half-up rounding
  const num = x.n * 10n ** BigInt(y.s + scale) * 2n;
  const den = y.n * 10n ** BigInt(x.s);
  const q = (num / den + 1n) / 2n;
  const str = q.toString().padStart(scale + 1, '0');
  const int = str.slice(0, str.length - scale);
  const frac = str.slice(str.length - scale).replace(/0+$/, '');
  return frac ? `${int}.${frac}` : int;
}

