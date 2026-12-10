import {AnalysisSignal} from './analysis-api.service';
import {bucketSeverity, componentProgress, dimensionKeyLabel, scoreComponentKeys, formatSignalParams, groupSignals, signalDescriptionKey, sparklinePoints} from './analysis-utils';

const signal = (id: string, severity: AnalysisSignal['severity']): AnalysisSignal => ({
  id, severity, asset_id: null, account_id: null, rule: 'idle_cash', title_key: 'analysis.signals.idle_cash.title', params: {}, created_at: '', date: '',
});

describe('analysis utils', () => {
  it('should map the buckets to tag severities', () => {
    expect(bucketSeverity('reinforce')).toBe('success');
    expect(bucketSeverity('hold')).toBe('info');
    expect(bucketSeverity('watch')).toBe('warn');
    expect(bucketSeverity('review')).toBe('danger');
    expect(bucketSeverity(null)).toBe('secondary');
  });

  it('should format fraction params as percentages and keep amounts and strings', () => {
    const p = formatSignalParams({excess_12m: -0.14, benchmark: 'CAC 40', days: 12, cash_amount: 1500.5, x: null}, 'en');
    expect(p['excess_12m']).toBe('-14 %');
    expect(p['benchmark']).toBe('CAC 40');
    expect(p['days']).toBe('12');
    expect(p['cash_amount']).toBe('1,500.5');
    expect(p['x']).toBe('—');
  });

  it('should group the signals by severity in display order', () => {
    const groups = groupSignals([signal('1', 'info'), signal('2', 'critical'), signal('3', 'info')]);
    expect(groups.map(g => g.severity)).toEqual(['critical', 'info']);
    expect(groups[1].items.map(s => s.id)).toEqual(['1', '3']);
  });

  it('should derive the description key from the title key', () => {
    expect(signalDescriptionKey('analysis.signals.underperformance.title')).toBe('analysis.signals.underperformance.description');
  });

  it('should build sparkline points, empty below two values', () => {
    expect(sparklinePoints([1])).toBe('');
    expect(sparklinePoints([0, 10], 10, 10)).toBe('0.0,10.0 10.0,0.0');
  });

  it('should label the allocation keys per dimension', () => {
    const t = (k: string) => k === 'assets.types.stock' ? 'Actions' : k;
    expect(dimensionKeyLabel('asset_type', 'stock', t, 'fr')).toBe('Actions');
    expect(dimensionKeyLabel('asset', 'uuid', t, 'fr', {uuid: 'CW8'})).toBe('CW8');
    expect(dimensionKeyLabel('currency', 'EUR', t, 'fr')).toBe('EUR');
  });
});

describe('score helpers', () => {
  it('should compute the component progress, clamped', () => {
    expect(componentProgress(10, 20)).toBe(50);
    expect(componentProgress(-5, 20)).toBe(0);
    expect(componentProgress(5, 0)).toBe(0);
  });

  it('should fall back to a generic text for an unknown component', () => {
    expect(scoreComponentKeys('trend')).toEqual({title: 'analysis.score.trend.title', description: 'analysis.score.trend.description', known: true});
    expect(scoreComponentKeys('new_factor').known).toBe(false);
    expect(scoreComponentKeys('new_factor').title).toBe('analysis.score.unknown.title');
  });
});
