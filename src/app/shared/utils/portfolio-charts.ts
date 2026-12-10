/**
 * Geometry of the portfolio charts (plain SVG, no chart library). Amounts are API decimal strings: they are
 * parsed to floats for drawing only, never for display.
 */

/** Colors of the series (PrimeNG palette variables, hex fallbacks). */
export const SERIES_COLORS = [
  'var(--p-primary-500, #6366f1)',
  'var(--p-emerald-500, #10b981)',
  'var(--p-amber-500, #f59e0b)',
  'var(--p-sky-500, #0ea5e9)',
  'var(--p-rose-500, #f43f5e)',
  'var(--p-violet-500, #8b5cf6)',
  'var(--p-teal-500, #14b8a6)',
  'var(--p-orange-500, #f97316)',
];

export interface ChartGeometry {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface ChartTick {
  value: number;
  y: number;
}

export interface ChartLabel {
  text: string;
  x: number;
}

/** Parses an API decimal string for drawing (0 when empty or invalid). */
export function num(value: string | null | undefined): number {
  const v = parseFloat(value ?? '');
  return isFinite(v) ? v : 0;
}

/** Rounds a value up to a "nice" value (1, 2, 2.5, 5 x 10^n). */
export function niceStep(value: number): number {
  if (value <= 0) {
    return 1;
  }
  const exp = Math.pow(10, Math.floor(Math.log10(value)));
  const fraction = value / exp;
  return ([1, 2, 2.5, 5, 10].find(n => fraction <= n) ?? 10) * exp;
}

/** Nice axis bounds and ticks for a range of values. */
export function niceScale(min: number, max: number, tickCount = 4): {min: number; max: number; ticks: number[]} {
  if (min === max) {
    if (min === 0) {
      max = 1;
    } else if (min > 0) {
      min = 0;
    } else {
      max = 0;
    }
  }
  const step = niceStep((max - min) / tickCount);
  const low = Math.floor(min / step) * step;
  const high = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = low; v <= high + step / 2; v += step) {
    ticks.push(Math.round(v * 1e9) / 1e9);
  }
  return {min: low, max: high, ticks};
}

/** At most `max` evenly spread labels of the dates. */
function dateLabels(dates: string[], x: (i: number) => number, max = 6): ChartLabel[] {
  const every = Math.max(1, Math.ceil(dates.length / max));
  return dates.map((text, i) => ({text, x: x(i), keep: i % every === 0})).filter(l => l.keep).map(({text, x: lx}) => ({text, x: lx}));
}

export interface StackInput {
  key: string;
  label: string;
  points: {date?: string; value?: string}[];
}

export interface StackedArea {
  key: string;
  label: string;
  color: string;
  /** Closed area between the bottom and the top of the layer. */
  area: string;
  /** Top line of the layer. */
  line: string;
  last: number;
}

export interface StackedChart {
  dates: string[];
  areas: StackedArea[];
  ticks: ChartTick[];
  labels: ChartLabel[];
  /** Hover columns: one per date, with the total. */
  columns: {date: string; x: number; width: number; total: number}[];
}

/** Stacked areas of series sharing a time axis (missing points count as 0). */
export function buildStackedChart(series: StackInput[], g: ChartGeometry, tickCount = 4): StackedChart {
  let dates = [...new Set(series.flatMap(s => s.points.map(p => p.date ?? '')))].filter(d => d).sort();
  let values = series.map(s => {
    const byDate = new Map(s.points.map(p => [p.date ?? '', num(p.value)]));
    return dates.map(d => byDate.get(d) ?? 0);
  });
  // Skip the leading empty dates (before the first holding) so the chart doesn't open on a vertical jump from 0.
  const first = dates.findIndex((_, di) => values.some(row => row[di] !== 0));
  if (first > 0) {
    dates = dates.slice(first);
    values = values.map(row => row.slice(first));
  }
  const tops: number[][] = [];
  const totals = dates.map(() => 0);
  values.forEach((row, si) => {
    tops[si] = row.map((v, di) => {
      totals[di] += v;
      return totals[di];
    });
  });
  const scale = niceScale(Math.min(0, ...totals, ...tops.flat()), Math.max(0, ...totals, ...tops.flat()), tickCount);
  const plotW = g.width - g.left - g.right;
  const plotH = g.height - g.top - g.bottom;
  const y = (v: number) => g.top + plotH - ((v - scale.min) / (scale.max - scale.min)) * plotH;
  const x = (i: number) => g.left + (dates.length > 1 ? (plotW * i) / (dates.length - 1) : plotW / 2);
  const f = (v: number) => v.toFixed(1);

  const areas = series.map((s, si) => {
    const top = tops[si];
    const bottom = si === 0 ? dates.map(() => 0) : tops[si - 1];
    const line = top.map((v, i) => `${i === 0 ? 'M' : 'L'}${f(x(i))} ${f(y(v))}`).join(' ');
    const back = bottom.map((v, i) => `L${f(x(i))} ${f(y(v))}`).reverse().join(' ');
    return {
      key: s.key, label: s.label, color: SERIES_COLORS[si % SERIES_COLORS.length],
      area: dates.length > 0 ? `${line} ${back} Z` : '', line, last: values[si][values[si].length - 1] ?? 0,
    };
  });
  const colWidth = dates.length > 1 ? plotW / (dates.length - 1) : plotW;
  return {
    dates,
    areas,
    ticks: scale.ticks.map(value => ({value, y: y(value)})),
    labels: dateLabels(dates, x),
    columns: dates.map((date, i) => ({date, x: x(i) - colWidth / 2, width: colWidth, total: totals[i]})),
  };
}

export interface LineInput {
  key: string;
  label: string;
  /** One value per date; null leaves a gap. */
  values: (number | null)[];
  color?: string;
  dashed?: boolean;
}

export interface LinePath {
  key: string;
  label: string;
  color: string;
  dashed: boolean;
  path: string;
  /** Y of each point (null: no value), for the hover markers. */
  ys: (number | null)[];
}

export interface LineChart {
  lines: LinePath[];
  ticks: ChartTick[];
  labels: ChartLabel[];
  zeroY: number | null;
  /** Hover columns: one per date. */
  columns: {date: string; index: number; x: number; width: number}[];
}

/** Lines on a shared time axis (the axis includes 0 only when `includeZero`). */
export function buildLineChart(dates: string[], lines: LineInput[], g: ChartGeometry, includeZero = false, tickCount = 4): LineChart {
  const all = lines.flatMap(l => l.values.filter((v): v is number => v !== null && isFinite(v)));
  const lo = all.length ? Math.min(...all) : 0;
  const hi = all.length ? Math.max(...all) : 1;
  const scale = niceScale(includeZero ? Math.min(0, lo) : lo, includeZero ? Math.max(0, hi) : hi, tickCount);
  const plotW = g.width - g.left - g.right;
  const plotH = g.height - g.top - g.bottom;
  const y = (v: number) => g.top + plotH - ((v - scale.min) / (scale.max - scale.min)) * plotH;
  const x = (i: number) => g.left + (dates.length > 1 ? (plotW * i) / (dates.length - 1) : plotW / 2);

  return {
    lines: lines.map((l, li) => {
      let pen = 'M';
      const path = l.values.map((v, i) => {
        if (v === null || !isFinite(v)) {
          pen = 'M';
          return '';
        }
        const segment = `${pen}${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
        pen = 'L';
        return segment;
      }).filter(s => s).join(' ');
      const ys = l.values.map(v => v === null || !isFinite(v) ? null : y(v));
      return {key: l.key, label: l.label, color: l.color ?? SERIES_COLORS[li % SERIES_COLORS.length], dashed: !!l.dashed, path, ys};
    }),
    ticks: scale.ticks.map(value => ({value, y: y(value)})),
    labels: dateLabels(dates, x),
    zeroY: scale.min <= 0 && scale.max >= 0 ? y(0) : null,
    columns: dates.map((date, i) => {
      const width = dates.length > 1 ? plotW / (dates.length - 1) : plotW;
      return {date, index: i, x: x(i) - width / 2, width};
    }),
  };
}

export interface BarInput {
  label: string;
  /** Stacked parts (positive values). */
  parts: number[];
}

export interface BarChart {
  bars: {label: string; x: number; width: number; total: number; segments: {y: number; height: number; color: string; value: number}[]}[];
  ticks: ChartTick[];
  labels: ChartLabel[];
}

/** Stacked vertical bars (negative parts are ignored). */
export function buildBarChart(rows: BarInput[], colors: string[], g: ChartGeometry, tickCount = 4): BarChart {
  const totals = rows.map(r => r.parts.reduce((sum, v) => sum + Math.max(v, 0), 0));
  const scale = niceScale(0, Math.max(0, ...totals), tickCount);
  const plotW = g.width - g.left - g.right;
  const plotH = g.height - g.top - g.bottom;
  const y = (v: number) => g.top + plotH - (v / scale.max) * plotH;
  const slot = rows.length > 0 ? plotW / rows.length : plotW;
  const width = Math.min(slot * 0.6, 32);
  const cx = (i: number) => g.left + slot * i + slot / 2;

  return {
    bars: rows.map((r, i) => {
      let acc = 0;
      const segments = r.parts.map((v, pi) => {
        const value = Math.max(v, 0);
        const top = y(acc + value);
        const segment = {y: top, height: y(acc) - top, color: colors[pi % colors.length], value};
        acc += value;
        return segment;
      }).filter(s => s.value > 0);
      return {label: r.label, x: cx(i) - width / 2, width, total: totals[i], segments};
    }),
    ticks: scale.ticks.map(value => ({value, y: y(value)})),
    labels: dateLabels(rows.map(r => r.label), cx, 12),
  };
}

/**
 * Closes a line path down to a baseline (area fill). Gaps are ignored: the area spans from the first to the last point.
 * Returns '' for an empty path.
 */
export function areaPath(path: string, baselineY: number): string {
  const points = [...path.matchAll(/[ML]\s*(-?[\d.]+)\s+(-?[\d.]+)/g)].map(m => [m[1], m[2]]);
  if (!points.length) {
    return '';
  }
  const body = points.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ');
  const base = baselineY.toFixed(1);
  return `${body} L${points[points.length - 1][0]} ${base} L${points[0][0]} ${base} Z`;
}
