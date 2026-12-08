import {fromIsoDay, toIsoDay} from '@shared/utils/date';
import {PeriodSelection, periodStartDay} from '@shared/utils/portfolio';

export type ChartGranularity = 'auto' | 'day' | 'week' | 'month';
export type ChartMetric = 'value' | 'performance';
export type ChartType = 'line' | 'area' | 'stacked';
export type ChartPeriod = PeriodSelection;

export const CHART_PERIODS: ChartPeriod[] = ['1D', '7D', '1M', '3M', 'YTD', '1Y', '3Y', 'ALL', 'CUSTOM'];
export const CHART_GRANULARITIES: ChartGranularity[] = ['auto', 'day', 'week', 'month'];

export interface ChartRange {
  /** Calendar days, undefined = open bound. */
  from?: string;
  to?: string;
}

/** Bounds of a period: a preset, or a custom [from, to] range (an incomplete custom range is open-ended). */
export function chartRange(period: ChartPeriod, custom: (Date | null)[] | null, now = new Date()): ChartRange {
  if (period === 'CUSTOM') {
    const from = custom?.[0] ?? null;
    const to = custom?.[1] ?? null;
    return {from: from ? toIsoDay(from) : undefined, to: to ? toIsoDay(to) : undefined};
  }
  return {from: periodStartDay(period, now), to: undefined};
}

/** Granularity of the points: the explicit one, else from the range length (keeps ~30-200 points). */
export function resolveGranularity(granularity: ChartGranularity, range: ChartRange, firstDate?: string, now = new Date()): 'day' | 'week' | 'month' {
  if (granularity !== 'auto') {
    return granularity;
  }
  const from = fromIsoDay(range.from ?? firstDate);
  const to = fromIsoDay(range.to) ?? now;
  if (!from) {
    return 'month';
  }
  const days = (to.getTime() - from.getTime()) / 86_400_000;
  if (days <= 180) {
    return 'day';
  }
  return days <= 3 * 366 ? 'week' : 'month';
}

