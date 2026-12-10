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
 * Converts a picked day and an optional "HH:mm" time to an API instant. Like the day, the time is stored as typed
 * (wall clock kept in UTC), whatever the time zone: "14:30" stays "14:30" everywhere.
 */
export function toUtcIso(date: Date, time?: string | null): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec((time ?? '').trim());
  const hours = match ? Math.min(+match[1], 23) : 0;
  const minutes = match ? Math.min(+match[2], 59) : 0;
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), hours, minutes)).toISOString().replace('.000Z', 'Z');
}

/** Returns the "HH:mm" time of an API instant (UTC wall clock), or '' at midnight (no time given). */
export function utcIsoToTime(value: string | null | undefined): string {
  if (!value) {
    return '';
  }
  const d = new Date(value);
  if (isNaN(d.getTime()) || (d.getUTCHours() === 0 && d.getUTCMinutes() === 0)) {
    return '';
  }
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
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
export function formatUtcDate(value: string | null | undefined, locale: string, options: Intl.DateTimeFormatOptions = {dateStyle: 'medium'},
                              format: DateFormatPreference = currentDateFormat): string {
  if (!value) {
    return '';
  }
  const d = new Date(value);
  if (isNaN(d.getTime())) {
    return '';
  }
  // A user-chosen format only applies to full dates (day + month + year), not to partial ones (e.g. "4" or "déc.")
  const fullDate = !!options.dateStyle || (!!options.day && !!options.month && !!options.year);
  if (format === 'auto' || !fullDate) {
    return new Intl.DateTimeFormat(locale, {...options, timeZone: 'UTC'}).format(d);
  }
  const date = format === 'long'
    ? new Intl.DateTimeFormat(locale, {dateStyle: 'long', timeZone: 'UTC'}).format(d)
    : formatNumericDay(d, format);
  const timeStyle = options.timeStyle;
  const hasTime = !!timeStyle || options.hour !== undefined;
  if (!hasTime) {
    return date;
  }
  const time = new Intl.DateTimeFormat(locale, timeStyle
    ? {timeStyle, timeZone: 'UTC'}
    : {hour: options.hour, minute: options.minute, second: options.second, hour12: options.hour12, timeZone: 'UTC'}).format(d);
  return `${date} ${time}`;
}

/** Date display formats the user can choose in the settings. `auto` follows the language. */
export const DATE_FORMAT_PREFERENCES = ['auto', 'dmy', 'mdy', 'ymd', 'long'] as const;
export type DateFormatPreference = typeof DATE_FORMAT_PREFERENCES[number];

export function isDateFormatPreference(value: unknown): value is DateFormatPreference {
  return typeof value === 'string' && (DATE_FORMAT_PREFERENCES as readonly string[]).includes(value);
}

/** Format applied by formatUtcDate (set by DateFormatService from the user's settings). */
let currentDateFormat: DateFormatPreference = 'auto';

export function setCurrentDateFormat(format: DateFormatPreference): void {
  currentDateFormat = format;
}

export function getCurrentDateFormat(): DateFormatPreference {
  return currentDateFormat;
}

/**
 * Date picker (PrimeNG) pattern of a format. `auto` and `long` use the numeric order of the language
 * (e.g. fr "dd/mm/yy", en "mm/dd/yy", de "dd.mm.yy") so that what the user types matches what they read.
 */
export function datePickerPattern(format: DateFormatPreference, locale = 'en'): string {
  switch (format) {
    case 'dmy':
      return 'dd/mm/yy';
    case 'mdy':
      return 'mm/dd/yy';
    case 'ymd':
      return 'yy-mm-dd';
    default:
      return localeDatePickerPattern(locale);
  }
}

/** Numeric date pattern of a locale, in PrimeNG syntax (yy = 4-digit year). */
export function localeDatePickerPattern(locale: string): string {
  try {
    const parts = new Intl.DateTimeFormat(locale, {day: '2-digit', month: '2-digit', year: 'numeric'})
      .formatToParts(new Date(Date.UTC(2026, 11, 31)));
    let pattern = '';
    for (const part of parts) {
      if (part.type === 'day') pattern += 'dd';
      else if (part.type === 'month') pattern += 'mm';
      else if (part.type === 'year') pattern += 'yy';
      else if (part.type === 'literal') pattern += part.value.trim() || ' ';
    }
    return /^(dd|mm|yy)\W(dd|mm|yy)\W(dd|mm|yy)$/.test(pattern) ? pattern : 'mm/dd/yy';
  } catch {
    return 'mm/dd/yy';
  }
}

/**
 * Lenient parsing of a typed date, in the field order of a PrimeNG pattern:
 * any separator ("25/11/2026", "25-11-2026", "25.11.2026", "25 11 2026"), no separator ("25112026"),
 * single digits ("5/1/2026") and 2-digit years ("25/11/26" -> 2026). Returns null when not a real date.
 */
export function parseLooseDate(text: string | null | undefined, pattern: string): Date | null {
  const order = (pattern.match(/dd|mm|yy/g) ?? []) as ('dd' | 'mm' | 'yy')[];
  if (order.length !== 3) {
    return null;
  }
  const value = (text ?? '').trim();
  let groups = value.split(/\D+/).filter(Boolean);
  if (groups.length === 1 && /^\d{8}$/.test(groups[0])) {
    // Compact form: year has 4 digits, day / month 2
    const g = groups[0];
    groups = [];
    let i = 0;
    for (const field of order) {
      const len = field === 'yy' ? 4 : 2;
      groups.push(g.slice(i, i + len));
      i += len;
    }
  }
  if (groups.length !== 3 || groups.some(g => g.length > 4)) {
    return null;
  }
  const fields: Record<string, number> = {};
  order.forEach((field, i) => fields[field] = Number(groups[i]));
  let year = fields['yy'];
  if (groups[order.indexOf('yy')].length <= 2) {
    year += 2000;
  }
  const month = fields['mm'];
  const day = fields['dd'];
  if (year < 1000 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

function formatNumericDay(d: Date, format: 'dmy' | 'mdy' | 'ymd'): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = String(d.getUTCFullYear());
  const m = pad(d.getUTCMonth() + 1);
  const day = pad(d.getUTCDate());
  if (format === 'dmy') {
    return `${day}/${m}/${y}`;
  }
  if (format === 'mdy') {
    return `${m}/${day}/${y}`;
  }
  return `${y}-${m}-${day}`;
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

/**
 * Parses a typed time leniently ("14:30", "1430", "14h30", "14.30", "9", "9:5"): a Date of today at that time,
 * or null when it is not a valid time.
 */
export function parseLooseTime(text: string): Date | null {
  const t = (text ?? '').trim().toLowerCase();
  let match = /^(\d{1,2})\s*[:h.\s]\s*(\d{1,2})?$/.exec(t) ?? /^(\d{1,2})$/.exec(t);
  if (!match && /^\d{3,4}$/.test(t)) {
    match = ['', t.slice(0, t.length - 2), t.slice(-2)] as unknown as RegExpExecArray;
  }
  if (!match) {
    return null;
  }
  const hours = +match[1];
  const minutes = match[2] ? +match[2] : 0;
  if (hours > 23 || minutes > 59) {
    return null;
  }
  const d = new Date();
  d.setHours(hours, minutes, 0, 0);
  return d;
}

/** "HH:mm" of a Date (local wall clock), '' for none. */
export function formatTime(date: Date | null | undefined): string {
  if (!date || isNaN(date.getTime())) {
    return '';
  }
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Date of today at a "HH:mm" time, null for none. */
export function timeToDate(time: string | null | undefined): Date | null {
  return time ? parseLooseTime(time) : null;
}

