/** Axis value formats of the portfolio charts. */
export type ChartFormat = 'amount' | 'percent' | 'count';

/** Formats an axis / tooltip value (compact amounts, percentages of ratios). */
export function formatChartValue(value: number, locale: string, format: ChartFormat = 'amount', currency?: string): string {
  if (format === 'percent') {
    return new Intl.NumberFormat(locale, {style: 'percent', maximumFractionDigits: 1}).format(value);
  }
  const compact = new Intl.NumberFormat(locale, {notation: 'compact', maximumFractionDigits: 1}).format(value);
  if (format === 'count') {
    return compact;
  }
  return currency ? `${compact} ${currency}` : compact;
}
