import {buildDonutSlices, buildSeriesChart, MAX_SLICES, niceCeil} from './chart-utils';

describe('overview chart utils', () => {
  it('should build doughnut slices sorted by weight with consecutive offsets', () => {
    const slices = buildDonutSlices([
      {id: 'b', label: 'ETH', weight: '23.79'},
      {id: 'a', label: 'BTC', weight: '76.21'},
      {id: 'z', label: 'Zero', weight: '0'},
    ], 'Other');

    expect(slices.map(s => s.label)).toEqual(['BTC', 'ETH']);
    expect(slices[0].offset).toBe(25);
    expect(slices[1].offset).toBeCloseTo(25 - 76.21);
    expect(slices[0].dash).toBe('76.21 23.79');
  });

  it('should merge the smallest slices into "other"', () => {
    const items = Array.from({length: MAX_SLICES + 3}, (_, i) => ({id: `${i}`, label: `A${i}`, weight: `${10 - i * 0.5}`}));
    const slices = buildDonutSlices(items, 'Other');

    expect(slices).toHaveLength(MAX_SLICES + 1);
    const other = slices[slices.length - 1];
    expect(other.other).toBe(true);
    expect(other.label).toBe('Other');
    expect(other.weight).toBeCloseTo(items.slice(MAX_SLICES).reduce((sum, i) => sum + parseFloat(i.weight), 0));
  });

  it('should carry the values and sum them in "other"', () => {
    const items = Array.from({length: MAX_SLICES + 2}, (_, i) => ({id: `a${i}`, label: `A${i}`, weight: String(20 - i), value: String(100 - i), image: i === 0 ? 'flag.png' : null}));
    const slices = buildDonutSlices(items, 'Other');
    expect(slices[0].value).toBe(100);
    expect(slices[0].image).toBe('flag.png');
    expect(slices[slices.length - 1].value).toBe(100 - MAX_SLICES + 100 - MAX_SLICES - 1);
  });

  it('should return no slice without allocation', () => {
    expect(buildDonutSlices([], 'Other')).toEqual([]);
  });

  it('should round up to nice values', () => {
    expect(niceCeil(0)).toBe(1);
    expect(niceCeil(7900)).toBe(10000);
    expect(niceCeil(2100)).toBe(2500);
    expect(niceCeil(120)).toBe(200);
  });

  it('should build bars and lines, handling negative flows', () => {
    const geometry = {width: 600, height: 200, left: 40, right: 10, top: 10, bottom: 20};
    const chart = buildSeriesChart([
      {month: '2026-10', net_invested: '4900', cost_basis: '7906', cumulative_net_invested: '7900'},
      {month: '2026-11', net_invested: '-2000', cost_basis: '6304.5', cumulative_net_invested: '5900'},
    ], geometry);

    expect(chart.bars).toHaveLength(2);
    expect(chart.bars[0].negative).toBe(false);
    expect(chart.bars[1].negative).toBe(true);
    // Positive bars end on the zero line, negative bars start on it
    expect(chart.bars[0].y + chart.bars[0].height).toBeCloseTo(chart.zeroY);
    expect(chart.bars[1].y).toBeCloseTo(chart.zeroY);
    expect(chart.costBasisPath.startsWith('M')).toBe(true);
    expect(chart.points[0].costBasisY).toBeLessThan(chart.zeroY);
    expect(chart.ticks).toHaveLength(5);
  });

  it('should not fail on an empty series', () => {
    const chart = buildSeriesChart([], {width: 600, height: 200, left: 40, right: 10, top: 10, bottom: 20});
    expect(chart.bars).toEqual([]);
    expect(chart.costBasisPath).toBe('');
  });
});
