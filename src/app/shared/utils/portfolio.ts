import {toIsoDay} from "@shared/utils/date";

/** Period presets of the portfolio endpoints. */
export type PortfolioPeriod = '1D' | '7D' | '1M' | '3M' | 'YTD' | '1Y' | '3Y' | 'ALL';

/** A period preset or a custom range. */
export type PeriodSelection = PortfolioPeriod | 'CUSTOM';

export const PORTFOLIO_PERIODS: PortfolioPeriod[] = ['1D', '7D', '1M', '3M', 'YTD', '1Y', '3Y', 'ALL'];

/** First day (YYYY-MM-DD) of a period preset, undefined for "ALL". */
export function periodStartDay(period: PortfolioPeriod, now = new Date()): string | undefined {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  switch (period) {
    case '1D':
      start.setDate(start.getDate() - 1);
      break;
    case '7D':
      start.setDate(start.getDate() - 7);
      break;
    case '1M':
      start.setMonth(start.getMonth() - 1);
      break;
    case '3M':
      start.setMonth(start.getMonth() - 3);
      break;
    case '1Y':
      start.setFullYear(start.getFullYear() - 1);
      break;
    case '3Y':
      start.setFullYear(start.getFullYear() - 3);
      break;
    case 'YTD':
      start.setMonth(0, 1);
      break;
    default:
      return undefined;
  }
  return toIsoDay(start);
}

/** Points granularity of a period (keeps the charts readable). */
export function periodGranularity(period: PortfolioPeriod): 'day' | 'week' | 'month' {
  switch (period) {
    case '3Y':
      return 'week';
    case 'ALL':
      return 'month';
    default:
      return 'day';
  }
}

/** First day of the month `months` months before the current one (income chart window). */
export function monthsAgoStartDay(months: number, now = new Date()): string {
  return toIsoDay(new Date(now.getFullYear(), now.getMonth() - months, 1));
}

/** Converts a ratio decimal string ("0.0832") to a percentage decimal string ("8.32"); undefined when empty. */
export function ratioToPercent(value: string | null | undefined, digits = 2): string | undefined {
  if (value === null || value === undefined || value === '') {
    return undefined;
  }
  const v = parseFloat(value);
  return isFinite(v) ? (v * 100).toFixed(digits) : undefined;
}

/** Non-breaking space between a number and its unit. */
const NBSP = String.fromCharCode(160);

/**
 * Formats a percentage for display ("12,5 %"), '' when empty or invalid.
 * `source`: 'percent' for API values already in % (weights, unrealized_pnl_percent, gain_percent: "12.5"),
 * 'ratio' for fractions (twr, xirr: "0.125"). Never scale a 'percent' value again.
 */
export function formatPercent(value: string | number | null | undefined, locale: string, source: 'percent' | 'ratio',
                              digits = 2): string {
  if (value === null || value === undefined || value === '') {
    return '';
  }
  const v = typeof value === 'number' ? value : parseFloat(value);
  if (!isFinite(v)) {
    return '';
  }
  const pct = source === 'ratio' ? v * 100 : v;
  return `${new Intl.NumberFormat(locale, {minimumFractionDigits: 0, maximumFractionDigits: digits}).format(pct)}${NBSP}%`;
}

/** Sign of an API decimal string, for coloring (display only). */
export function decimalSign(value: string | null | undefined): -1 | 0 | 1 {
  const v = parseFloat(value ?? '');
  if (!isFinite(v) || v === 0) {
    return 0;
  }
  return v < 0 ? -1 : 1;
}

/** Tailwind classes of a signed amount. */
export function signClass(value: string | null | undefined): string {
  switch (decimalSign(value)) {
    case 1:
      return 'text-green-600 dark:text-green-400';
    case -1:
      return 'text-red-600 dark:text-red-400';
    default:
      return '';
  }
}

/** Progress (0-100) of the deposits against a ceiling, undefined without ceiling. */
export function ceilingProgress(deposits: string | null | undefined, ceiling: string | null | undefined): number | undefined {
  const c = parseFloat(ceiling ?? '');
  if (!isFinite(c) || c <= 0) {
    return undefined;
  }
  const d = Math.max(parseFloat(deposits ?? '') || 0, 0);
  return Math.min(100, Math.round((d / c) * 1000) / 10);
}
