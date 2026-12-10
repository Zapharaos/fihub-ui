import {ModelsTransactionStatsPoint} from '@core/api';

/** Colors of the allocation slices (PrimeNG palette variables, hex fallbacks). */
export const CHART_COLORS = [
  'var(--p-primary-500, #6366f1)',
  'var(--p-emerald-500, #10b981)',
  'var(--p-amber-500, #f59e0b)',
  'var(--p-sky-500, #0ea5e9)',
  'var(--p-rose-500, #f43f5e)',
  'var(--p-violet-500, #8b5cf6)',
  'var(--p-teal-500, #14b8a6)',
  'var(--p-orange-500, #f97316)',
];

/** Slices beyond this number are merged into "other". */
export const MAX_SLICES = 7;

export interface DonutSlice {
  id: string;
  label: string;
  /** Percentage between 0 and 100 (display only: amounts stay decimal strings). */
  weight: number;
  color: string;
  /** stroke-dasharray / stroke-dashoffset for a circle of circumference 100. */
  dash: string;
  offset: number;
  other: boolean;
  /** Amount of the slice (sum of the merged ones for "other"), when the items carry one. */
  value?: number;
  /** Optional picture next to the label (country flag, logo). */
  image?: string | null;
}

export interface Allocation {
  id?: string;
  label?: string;
  weight?: string;
  value?: string;
  image?: string | null;
}

const round = (v: number) => Math.round(v * 100) / 100;

/** Builds the slices of a doughnut (circumference 100), merging the smallest ones into "other". */
export function buildDonutSlices(items: Allocation[], otherLabel: string, maxSlices = MAX_SLICES): DonutSlice[] {
  const parsed = items
    .map(i => ({
      id: i.id ?? i.label ?? '', label: i.label ?? '', weight: Math.max(parseFloat(i.weight ?? '0') || 0, 0),
      value: i.value !== undefined ? parseFloat(i.value) || 0 : undefined, image: i.image,
    }))
    .filter(i => i.weight > 0)
    .sort((a, b) => b.weight - a.weight);

  // a single small remainder is shown as is rather than as "Others"
  const limit = parsed.length === maxSlices + 1 ? maxSlices + 1 : maxSlices;
  const kept = parsed.slice(0, limit);
  const rest = parsed.slice(limit);
  const slices = kept.map(i => ({...i, other: false}));
  if (rest.length > 0) {
    const hasValue = rest.some(i => i.value !== undefined);
    slices.push({
      id: '__other__', label: otherLabel, weight: rest.reduce((sum, i) => sum + i.weight, 0), other: true,
      value: hasValue ? rest.reduce((sum, i) => sum + (i.value ?? 0), 0) : undefined, image: null,
    });
  }

  let offset = 25; // start at 12 o'clock
  return slices.map((s, index) => {
    const slice: DonutSlice = {
      ...s,
      color: s.other ? 'var(--p-surface-400, #9ca3af)' : CHART_COLORS[index % CHART_COLORS.length],
      dash: `${round(s.weight)} ${round(100 - s.weight)}`,
      offset,
    };
    offset -= s.weight;
    return slice;
  });
}

export interface SeriesGeometry {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface SeriesBar {
  month: string;
  value: number;
  x: number;
  y: number;
  width: number;
  height: number;
  negative: boolean;
}

export interface SeriesChart {
  ticks: {value: number; y: number}[];
  zeroY: number;
  bars: SeriesBar[];
  costBasisPath: string;
  netInvestedPath: string;
  labels: {month: string; x: number}[];
  points: {month: string; x: number; costBasisY: number; netInvestedY: number}[];
}

/** Rounds a maximum up to a "nice" value (1, 2, 2.5, 5 x 10^n). */
export function niceCeil(value: number): number {
  if (value <= 0) {
    return 1;
  }
  const exp = Math.pow(10, Math.floor(Math.log10(value)));
  const fraction = value / exp;
  const nice = [1, 2, 2.5, 5, 10].find(n => fraction <= n) ?? 10;
  return nice * exp;
}

/** Computes the geometry of the monthly chart: bars = monthly net flow, lines = cost basis and cumulative net invested. */
export function buildSeriesChart(series: ModelsTransactionStatsPoint[], g: SeriesGeometry, tickCount = 4): SeriesChart {
  const num = (v?: string) => parseFloat(v ?? '0') || 0;
  const values = series.flatMap(p => [num(p.net_invested), num(p.cost_basis), num(p.cumulative_net_invested)]);
  const max = niceCeil(Math.max(0, ...values));
  const min = Math.min(0, ...values);
  const lowStep = min < 0 ? -niceCeil(-min) : 0;
  const range = max - lowStep;

  const plotW = g.width - g.left - g.right;
  const plotH = g.height - g.top - g.bottom;
  const y = (v: number) => g.top + plotH - ((v - lowStep) / range) * plotH;
  const slot = series.length > 0 ? plotW / series.length : plotW;
  const x = (i: number) => g.left + slot * i + slot / 2;
  const barWidth = Math.min(slot * 0.6, 36);

  const zeroY = y(0);
  const ticks = Array.from({length: tickCount + 1}, (_, i) => {
    const value = lowStep + (range / tickCount) * i;
    return {value, y: y(value)};
  });

  const bars = series.map((p, i) => {
    const value = num(p.net_invested);
    const top = y(Math.max(value, 0));
    const bottom = y(Math.min(value, 0));
    return {
      month: p.month ?? '', value, x: x(i) - barWidth / 2, y: top, width: barWidth,
      height: Math.max(bottom - top, value === 0 ? 0 : 1), negative: value < 0,
    };
  });

  const path = (key: 'cost_basis' | 'cumulative_net_invested') =>
    series.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(num(p[key])).toFixed(1)}`).join(' ');

  // Show at most ~6 month labels
  const every = Math.max(1, Math.ceil(series.length / 6));
  return {
    ticks, zeroY, bars,
    costBasisPath: path('cost_basis'),
    netInvestedPath: path('cumulative_net_invested'),
    labels: series.map((p, i) => ({month: p.month ?? '', x: x(i), keep: i % every === 0})).filter(l => l.keep).map(({month, x: lx}) => ({month, x: lx})),
    points: series.map((p, i) => ({month: p.month ?? '', x: x(i), costBasisY: y(num(p.cost_basis)), netInvestedY: y(num(p.cumulative_net_invested))})),
  };
}

/**
 * Allocation items (weights in %) from labelled amounts: the positive amounts only, largest first.
 * Amounts are numbers or decimal strings.
 */
export function allocationFrom(entries: {id: string; label: string; value: number | string | undefined; image?: string | null}[]): Allocation[] {
  const items = entries
    .map(e => ({...e, amount: typeof e.value === 'number' ? e.value : parseFloat(e.value ?? '')}))
    .filter(e => isFinite(e.amount) && e.amount > 0);
  const total = items.reduce((acc, e) => acc + e.amount, 0);
  if (total <= 0) {
    return [];
  }
  return items
    .sort((a, b) => b.amount - a.amount)
    .map(e => ({id: e.id, label: e.label, value: String(e.amount), weight: String((e.amount / total) * 100), image: e.image ?? null}));
}

/** Sum of the allocation values, as a decimal string (center of a doughnut). */
export function allocationTotal(items: Allocation[]): string {
  return String(items.reduce((acc, i) => acc + (parseFloat(i.value ?? '') || 0), 0));
}

