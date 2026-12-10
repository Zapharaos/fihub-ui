/** Axis value formats of the portfolio charts. */
export type ChartFormat = 'amount' | 'percent' | 'count';

/** Amounts from which the axis labels are compacted ("120 k"). */
const COMPACT_FROM = 100_000;

/** Formats an axis / tooltip value (compact amounts, percentages of ratios). */
export function formatChartValue(value: number, locale: string, format: ChartFormat = 'amount', currency?: string): string {
  if (format === 'percent') {
    const compactPct = Math.abs(value) >= 100;
    return new Intl.NumberFormat(locale, {style: 'percent', maximumFractionDigits: 1, ...(compactPct ? {notation: 'compact'} : {})}).format(value);
  }
  // "k" / "M" only from 100 000: below, the full amount (no decimals) keeps the detail
  const compact = Math.abs(value) >= COMPACT_FROM
    ? new Intl.NumberFormat(locale, {notation: 'compact', maximumFractionDigits: 1}).format(value)
    : new Intl.NumberFormat(locale, {maximumFractionDigits: Math.abs(value) < 10 ? 2 : 0}).format(value);
  if (format === 'count') {
    return compact;
  }
  return currency ? `${compact} ${currency}` : compact;
}

/** Left margin (in viewBox units) wide enough for the y-axis labels (10px text, right-anchored 6 units from the plot). */
export function axisLeftMargin(labels: string[]): number {
  const longest = labels.reduce((m, l) => Math.max(m, l.length), 0);
  return Math.max(32, Math.ceil(longest * 6 + 12));
}
