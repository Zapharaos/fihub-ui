/** Axis value formats of the portfolio charts. */
export type ChartFormat = 'amount' | 'percent' | 'count';

/** Formats an axis / tooltip value (compact amounts, percentages of ratios). */
export function formatChartValue(value: number, locale: string, format: ChartFormat = 'amount', currency?: string): string {
  if (format === 'percent') {
    const compactPct = Math.abs(value) >= 100;
    return new Intl.NumberFormat(locale, {style: 'percent', maximumFractionDigits: 1, ...(compactPct ? {notation: 'compact'} : {})}).format(value);
  }
  const compact = new Intl.NumberFormat(locale, {notation: 'compact', maximumFractionDigits: 1}).format(value);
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
