import {buildBarChart, buildLineChart, buildStackedChart, niceScale} from './portfolio-charts';
import {ceilingProgress, decimalSign, formatPercent, monthsAgoStartDay, periodGranularity, periodStartDay, ratioToPercent, signClass} from './portfolio';

const G = {width: 600, height: 200, left: 40, right: 10, top: 10, bottom: 20};

describe('portfolio utils', () => {
  const now = new Date(2026, 11, 8);

  it('should compute the first day of the periods', () => {
    expect(periodStartDay('1D', now)).toBe('2026-12-07');
    expect(periodStartDay('7D', now)).toBe('2026-12-01');
    expect(periodStartDay('1M', now)).toBe('2026-11-08');
    expect(periodStartDay('YTD', now)).toBe('2026-01-01');
    expect(periodStartDay('3Y', now)).toBe('2023-12-08');
    expect(periodStartDay('ALL', now)).toBeUndefined();
    expect(periodGranularity('1Y')).toBe('day');
    expect(periodGranularity('ALL')).toBe('month');
    expect(monthsAgoStartDay(11, now)).toBe('2026-01-01');
  });

  it('should format percentages without double scaling', () => {
    const nbsp = ' ';
    // API weights / unrealized_pnl_percent are already in % ("12.5" = 12.5 %)
    expect(formatPercent('12.5', 'en', 'percent')).toBe(`12.5${nbsp}%`);
    expect(formatPercent('100', 'fr', 'percent', 1)).toBe(`100${nbsp}%`);
    expect(formatPercent('24.876', 'fr', 'percent')).toBe(`24,88${nbsp}%`);
    // TWR / XIRR are ratios
    expect(formatPercent('0.0832', 'en', 'ratio')).toBe(`8.32${nbsp}%`);
    expect(formatPercent('-0.5', 'en', 'ratio', 1)).toBe(`-50${nbsp}%`);
    expect(formatPercent(undefined, 'en', 'ratio')).toBe('');
    expect(formatPercent('abc', 'en', 'percent')).toBe('');
  });

  it('should format ratios and signs', () => {
    expect(ratioToPercent('0.0832')).toBe('8.32');
    expect(ratioToPercent('-0.5', 1)).toBe('-50.0');
    expect(ratioToPercent(undefined)).toBeUndefined();
    expect(decimalSign('-1.2')).toBe(-1);
    expect(decimalSign('0')).toBe(0);
    expect(signClass('3')).toContain('green');
    expect(signClass('')).toBe('');
  });

  it('should compute the ceiling progress', () => {
    expect(ceilingProgress('75000', '150000')).toBe(50);
    expect(ceilingProgress('200000', '150000')).toBe(100);
    expect(ceilingProgress('1000', undefined)).toBeUndefined();
  });
});

describe('portfolio charts', () => {
  it('should build nice scales', () => {
    expect(niceScale(0, 7900)).toEqual({min: 0, max: 8000, ticks: [0, 2000, 4000, 6000, 8000]});
    expect(niceScale(0, 0).max).toBe(1);
    expect(niceScale(-3, 5).min).toBeLessThanOrEqual(-3);
  });

  it('should stack the series on a shared time axis', () => {
    const chart = buildStackedChart([
      {key: 'a', label: 'PEA', points: [{date: '2026-01-01', value: '100'}, {date: '2026-01-02', value: '120'}]},
      {key: 'b', label: 'CTO', points: [{date: '2026-01-02', value: '30'}]},
    ], G);

    expect(chart.dates).toEqual(['2026-01-01', '2026-01-02']);
    expect(chart.columns.map(c => c.total)).toEqual([100, 150]);
    expect(chart.areas).toHaveLength(2);
    expect(chart.areas[1].last).toBe(30);
    expect(chart.areas[0].area.endsWith('Z')).toBe(true);
  });

  it('should draw lines with gaps', () => {
    const chart = buildLineChart(['d1', 'd2', 'd3'], [{key: 'twr', label: 'TWR', values: [0, null, 0.1]}], G, true);

    expect(chart.lines[0].path.match(/M/g)).toHaveLength(2);
    expect(chart.zeroY).not.toBeNull();
  });

  it('should stack the bars', () => {
    const chart = buildBarChart([{label: '2026-01', parts: [10, 5]}, {label: '2026-02', parts: [0, -3]}], ['a', 'b'], G);

    expect(chart.bars[0].total).toBe(15);
    expect(chart.bars[0].segments).toHaveLength(2);
    expect(chart.bars[1].segments).toHaveLength(0);
  });
});
