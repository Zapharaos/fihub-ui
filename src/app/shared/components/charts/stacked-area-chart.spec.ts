import {limitSeries} from './stacked-area-chart.component';

describe('limitSeries', () => {
  const s = (key: string, values: number[]) => ({key, label: key, points: values.map((v, i) => ({date: `2026-01-0${i + 1}`, value: String(v)}))});

  it('keeps the largest series by last value and sums the others', () => {
    const out = limitSeries([s('a', [1, 1]), s('b', [5, 9]), s('c', [2, 3]), s('d', [4, 2])], 2, 'Others');
    expect(out.map(x => x.key)).toEqual(['b', 'c', '__other__']);
    expect(out[2].points).toEqual([{date: '2026-01-01', value: '5'}, {date: '2026-01-02', value: '3'}]);
  });

  it('does not merge a single remaining series', () => {
    expect(limitSeries([s('a', [1]), s('b', [2]), s('c', [3])], 2, 'Others').length).toBe(3);
  });
});
