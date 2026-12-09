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

/** Granularity of a chart time axis. */
export type DateGranularity = 'day' | 'week' | 'month';

/**
 * Formats a chart date ("YYYY-MM" or "YYYY-MM-DD", UTC calendar day) for the current locale:
 *  - `axis`: short tick label — months "janv. 26", days / weeks "12 déc." (with a 2-digit year when `withYear`);
 *  - `full`: tooltip / legend — months "janvier 2026", days "12 déc. 2026", weeks "sem. du 7 déc. 2026"
 *    (`weekPrefix`, translated by the caller).
 * Returns the raw value when it cannot be parsed.
 */
export function formatChartDate(value: string, locale: string, granularity: DateGranularity, style: 'axis' | 'full' = 'axis',
                                withYear = false, weekPrefix = ''): string {
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(value ?? '');
  if (!match) {
    return value ?? '';
  }
  const monthOnly = !match[3] || granularity === 'month';
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, match[3] ? Number(match[3]) : 1));
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, {...o, timeZone: 'UTC'}).format(d);
  if (monthOnly) {
    return style === 'axis' ? fmt({month: 'short', year: '2-digit'}) : fmt({month: 'long', year: 'numeric'});
  }
  if (style === 'axis') {
    return fmt(withYear ? {day: 'numeric', month: 'short', year: '2-digit'} : {day: 'numeric', month: 'short'});
  }
  if (granularity === 'week') {
    // the point is the last day of the week: show the week start
    const start = new Date(d);
    start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
    const label = new Intl.DateTimeFormat(locale, {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'}).format(start);
    return weekPrefix ? `${weekPrefix} ${label}` : label;
  }
  return fmt({day: 'numeric', month: 'short', year: 'numeric'});
}

/** Granularity guessed from the dates of a chart (largest spacing of the first points: the edges may be partial). */
export function guessGranularity(dates: string[]): DateGranularity {
  if (dates.some(d => /^\d{4}-\d{2}$/.test(d))) {
    return 'month';
  }
  let days = 0;
  for (let i = 1; i < Math.min(dates.length, 4); i++) {
    days = Math.max(days, (Date.parse(dates[i]) - Date.parse(dates[i - 1])) / 86_400_000);
  }
  if (days >= 25) {
    return 'month';
  }
  return days >= 6 ? 'week' : 'day';
}

/** Whether the dates of a chart span more than ~10 months (the axis then shows the year). */
export function spansYears(dates: string[]): boolean {
  if (dates.length < 2) {
    return false;
  }
  return (Date.parse(dates[dates.length - 1]) - Date.parse(dates[0])) / 86_400_000 > 300;
}
