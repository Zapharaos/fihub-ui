/**
 * Date helpers for "date only" values exchanged with the API as RFC 3339 UTC instants.
 *
 * Convention (see API contract): a date picked by the user is sent as midnight UTC of the chosen day,
 * and dates coming from the API are always displayed in UTC so that the day never shifts.
 */

/**
 * Converts a date picked in the UI (local calendar day) to midnight UTC of that same day, as RFC 3339.
 * e.g. 4 December 2026 (any local time) -> "2026-12-04T00:00:00Z"
 */
export function toUtcMidnightIso(date: Date): string {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())).toISOString().replace('.000Z', 'Z');
}

/**
 * Converts the end of a picked day to the last instant of that day in UTC (used for inclusive "to" filters).
 */
export function toUtcEndOfDayIso(date: Date): string {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59)).toISOString().replace('.000Z', 'Z');
}

/**
 * Converts an API instant to a local Date holding the same calendar day as the UTC day (for date pickers).
 * e.g. "2026-12-04T00:00:00Z" -> 4 December 2026 00:00 local time.
 */
export function utcIsoToLocalDate(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const d = new Date(value);
  if (isNaN(d.getTime())) {
    return null;
  }
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/**
 * Formats a picked day as "YYYY-MM-DD" (used to store dates in URL query params).
 */
export function toIsoDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Parses a "YYYY-MM-DD" string to a local Date (inverse of toIsoDay). Returns null when invalid.
 */
export function fromIsoDay(value: string | null | undefined): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  if (!match) {
    return null;
  }
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return toIsoDay(date) === value ? date : null;
}

/**
 * Formats an API instant as a date in UTC, according to the locale (never shifts the day).
 */
export function formatUtcDate(value: string | null | undefined, locale: string, options: Intl.DateTimeFormatOptions = {dateStyle: 'medium'}): string {
  if (!value) {
    return '';
  }
  const d = new Date(value);
  if (isNaN(d.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat(locale, {...options, timeZone: 'UTC'}).format(d);
}
