/** Currency codes: ISO 4217 code or crypto ticker, uppercase. */
export const CURRENCY_REGEX = /^[A-Z0-9]{2,10}$/;

/** Currencies proposed by default in the forms (free input is also allowed). */
export const COMMON_CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'USDT', 'USDC', 'BTC', 'ETH'];

/** Default currency when none is provided. */
export const DEFAULT_CURRENCY = 'EUR';

/** Normalizes a currency input ("eur " -> "EUR"), or returns null if invalid. */
export function normalizeCurrency(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const code = value.trim().toUpperCase();
  return CURRENCY_REGEX.test(code) ? code : null;
}
