import {areaPath} from '@shared/utils/portfolio-charts';
import {chartRange, resolveGranularity} from './scope-chart';

describe('scope chart utils', () => {
  const now = new Date(2026, 5, 15);

  it('should compute the range of presets and custom periods', () => {
    expect(chartRange('1M', null, now)).toEqual({from: '2026-05-15', to: undefined});
    expect(chartRange('ALL', null, now)).toEqual({from: undefined, to: undefined});
    expect(chartRange('CUSTOM', [new Date(2026, 0, 1), new Date(2026, 1, 1)], now)).toEqual({from: '2026-01-01', to: '2026-02-01'});
    expect(chartRange('CUSTOM', [new Date(2026, 0, 1), null], now)).toEqual({from: '2026-01-01', to: undefined});
  });

  it('should pick a granularity from the range length', () => {
    expect(resolveGranularity('week', {}, undefined, now)).toBe('week');
    expect(resolveGranularity('auto', {from: '2026-03-01'}, undefined, now)).toBe('day');
    expect(resolveGranularity('auto', {from: '2024-06-15'}, undefined, now)).toBe('week');
    expect(resolveGranularity('auto', {}, '2018-01-01', now)).toBe('month');
    expect(resolveGranularity('auto', {}, undefined, now)).toBe('month');
  });

  it('should close a line path into an area', () => {
    expect(areaPath('M10.0 20.0 L30.0 5.0 M50.0 8.0', 100)).toBe('M10.0 20.0 L30.0 5.0 L50.0 8.0 L50.0 100.0 L10.0 100.0 Z');
    expect(areaPath('', 100)).toBe('');
  });
});
