import {TestBed} from '@angular/core/testing';
import {provideTranslateService, TranslateService} from '@ngx-translate/core';
import {of} from 'rxjs';
import {NotificationService} from '@shared/services/notification.service';
import {AssetAliasService} from '@shared/services/asset-alias.service';
import {AnalysisApiService, AnalysisSignal} from '../analysis-api.service';
import {AnalysisScopeService} from '../analysis-utils';
import {SimulateSaleDialogComponent} from '../components/simulate-sale-dialog.component';
import {AnalysisRebalanceComponent, driftRows} from './analysis-rebalance.component';
import {AnalysisSettingsComponent, toTargets} from './analysis-settings.component';
import {AnalysisSignalsComponent} from './analysis-signals.component';

const translateService = {instant: jest.fn((k: string) => k), getCurrentLang: () => 'en', onLangChange: of()};

function setup(api: Partial<Record<keyof AnalysisApiService, jest.Mock>>) {
  const notificationService = {showToastSuccess: jest.fn(), showToastError: jest.fn()};
  TestBed.configureTestingModule({
    providers: [
      AnalysisScopeService,
      {provide: AnalysisApiService, useValue: api},
      {provide: TranslateService, useValue: translateService},
      {provide: NotificationService, useValue: notificationService},
    ],
  });
  return {scope: TestBed.inject(AnalysisScopeService), notificationService};
}

describe('AnalysisSettingsComponent', () => {
  const api = () => ({
    getSettings: jest.fn().mockReturnValue(of({underperf_threshold: 0.1, overweight_threshold: 0.2, drawdown_threshold: 0.3, duplicate_correlation: 0.9,
      outperf_threshold: 0.15, idle_cash_threshold: 0.05, notify_critical: false})),
    getTargets: jest.fn().mockReturnValue(of({items: [{dimension: 'asset_type', key: 'stock', target: 0.6}]})),
    getBenchmarks: jest.fn().mockReturnValue(of({indices: [{asset_id: 'b1', symbol: '^FCHI', name: 'CAC 40'}],
      overrides: [{asset_id: 'a1', benchmark_asset_id: 'b1', is_default: false}, {asset_id: 'a2', benchmark_asset_id: 'b0', is_default: true}]})),
    getPositions: jest.fn().mockReturnValue(of({items: [{asset_id: 'a1', symbol: 'AIR.PA', name: 'Airbus'}]})),
    updateSettings: jest.fn((s: unknown) => of(s)),
    updateTargets: jest.fn().mockReturnValue(of({items: []})),
    setBenchmark: jest.fn().mockReturnValue(of({})),
  });

  it('should convert the targets between percent rows and fractions', () => {
    expect(toTargets([
      {dimension: 'asset_type', key: ' stock ', percent: 55.5},
      {dimension: 'country', key: '', percent: 10},
      {dimension: 'currency', key: 'EUR', percent: null},
    ])).toEqual([{dimension: 'asset_type', key: 'stock', target: 0.555}]);
  });

  it('should load the settings as percents and save them back as fractions', () => {
    const a = api();
    setup(a);
    const c = TestBed.runInInjectionContext(() => new AnalysisSettingsComponent()) as unknown as {
      ngOnInit: () => void; percents: Record<string, number>; saveSettings: () => void; overrides: () => Record<string, string | null>;
    };
    c.ngOnInit();
    expect(c.percents['overweight_threshold']).toBe(20);
    expect(c.overrides()).toEqual({a1: 'b1', a2: null});
    c.percents['overweight_threshold'] = 25;
    c.saveSettings();
    expect(a.updateSettings.mock.calls[0][0]).toMatchObject({overweight_threshold: 0.25, duplicate_correlation: 0.9, notify_critical: false});
  });

  it('should block saving targets of a dimension summing above 100 %', () => {
    const a = api();
    setup(a);
    const c = TestBed.runInInjectionContext(() => new AnalysisSettingsComponent()) as unknown as {
      ngOnInit: () => void; addTarget: () => void; updateTarget: (i: number, p: object) => void; saveTargets: () => void;
      invalidDimensions: () => string[];
    };
    c.ngOnInit();
    c.addTarget();
    c.updateTarget(1, {key: 'bond', percent: 50});
    expect(c.invalidDimensions()).toEqual(['asset_type']);
    c.saveTargets();
    expect(a.updateTargets).not.toHaveBeenCalled();

    c.updateTarget(1, {percent: 40});
    expect(c.invalidDimensions()).toEqual([]);
    c.saveTargets();
    expect(a.updateTargets).toHaveBeenCalledWith([{dimension: 'asset_type', key: 'stock', target: 0.6}, {dimension: 'asset_type', key: 'bond', target: 0.4}]);
  });

  it('should restore the previous benchmark when the override fails', () => {
    const a = api();
    a.setBenchmark.mockReturnValue(new (jest.requireActual('rxjs').Observable)((o: {error: (e: unknown) => void}) => o.error({status: 500})));
    const {notificationService} = setup(a);
    const c = TestBed.runInInjectionContext(() => new AnalysisSettingsComponent()) as unknown as {
      ngOnInit: () => void; setBenchmark: (a: string, b: string | null) => void; overrides: () => Record<string, string | null>;
    };
    c.ngOnInit();
    c.setBenchmark('a1', null);
    expect(a.setBenchmark).toHaveBeenCalledWith('a1', null);
    expect(c.overrides()['a1']).toBe('b1');
    expect(notificationService.showToastError).toHaveBeenCalled();
  });

  it('should show the translated message of a targets-invalid error', () => {
    const a = api();
    a.updateTargets.mockReturnValue(new (jest.requireActual('rxjs').Observable)((o: {error: (e: unknown) => void}) =>
      o.error({status: 400, error: {message: 'targets-invalid'}})));
    const {notificationService} = setup(a);
    const c = TestBed.runInInjectionContext(() => new AnalysisSettingsComponent()) as unknown as {ngOnInit: () => void; saveTargets: () => void};
    c.ngOnInit();
    c.saveTargets();
    expect(notificationService.showToastError).toHaveBeenCalledWith('analysis.errors.targets-invalid');
  });
});

describe('AnalysisSignalsComponent', () => {
  const items: AnalysisSignal[] = [
    {id: '1', asset_id: 'ast', account_id: 'acc', rule: 'underperformance', severity: 'critical', title_key: 'analysis.signals.underperformance.title',
      params: {symbol: 'AIR.PA', excess_12m: -0.14, benchmark: 'CAC 40'}, created_at: '', date: '2026-12-10'},
    {id: '2', asset_id: null, account_id: null, rule: 'idle_cash', severity: 'info', title_key: 'analysis.signals.idle_cash.title',
      params: {ratio: 0.08}, created_at: '', date: '2026-12-10'},
  ];

  it('should load the signals for the scope, group them and open the sale simulation of an asset signal', () => {
    const a = {getSignals: jest.fn().mockReturnValue(of({items}))};
    const {scope} = setup(a);
    scope.accountIds.set(['acc']);
    const c = TestBed.runInInjectionContext(() => new AnalysisSignalsComponent()) as unknown as {
      ngOnInit: () => void; groups: () => {severity: string}[]; params: (s: AnalysisSignal) => Record<string, string>;
      simulate: (s: AnalysisSignal) => void; dialogVisible: () => boolean; selectedSymbol: () => string;
    };
    c.ngOnInit();
    TestBed.tick();
    expect(a.getSignals).toHaveBeenCalledWith({accountIds: ['acc']}, []);
    expect(c.groups().map(g => g.severity)).toEqual(['critical', 'info']);
    expect(c.params(items[0])['excess_12m']).toBe('-14 %');

    c.simulate(items[0]);
    expect(c.dialogVisible()).toBe(true);
    expect(c.selectedSymbol()).toBe('AIR.PA');
  });
});

describe('AnalysisRebalanceComponent', () => {
  it('should join the before / after allocations with their drift', () => {
    const rows = driftRows({
      moves: [], total_tax_estimate: 0, total_fees_estimate: 0,
      before: [{dimension: 'asset_type', key: 'stock', actual: 0.6, target: 0.5}],
      after: [{dimension: 'asset_type', key: 'stock', actual: 0.51, target: 0.5}],
    }, (_d, k) => k.toUpperCase());
    expect(rows).toHaveLength(1);
    expect(rows[0].label).toBe('STOCK');
    expect(rows[0].driftBefore).toBeCloseTo(0.1);
    expect(rows[0].driftAfter).toBeCloseTo(0.01);
  });

  it('should send the extra cash, the sales toggle and the scoped accounts', () => {
    const a = {rebalance: jest.fn().mockReturnValue(of({moves: [], before: [], after: [], total_tax_estimate: 0, total_fees_estimate: 0}))};
    const {scope} = setup(a);
    scope.accountIds.set(['acc']);
    const c = TestBed.runInInjectionContext(() => new AnalysisRebalanceComponent()) as unknown as {
      extraCash: number; allowSales: boolean; run: () => void; result: () => unknown;
    };
    c.extraCash = 500;
    c.allowSales = true;
    c.run();
    expect(a.rebalance).toHaveBeenCalledWith({extra_cash: 500, allow_sales: true, account_ids: ['acc']});
    expect(c.result()).toBeDefined();
  });
});

describe('SimulateSaleDialogComponent', () => {
  it('should simulate the whole position when no quantity is given', () => {
    const result = {proceeds: 1500, tax: {regime: 'pfu', notes_keys: []}};
    const a = {simulateSale: jest.fn().mockReturnValue(of(result))};
    TestBed.configureTestingModule({providers: [provideTranslateService(), {provide: AnalysisApiService, useValue: a}]});
    const fixture = TestBed.createComponent(SimulateSaleDialogComponent);
    fixture.componentRef.setInput('assetId', 'ast');
    fixture.componentRef.setInput('initialAccountId', 'acc');
    const c = fixture.componentInstance as unknown as {
      visible: {set: (v: boolean) => void}; run: () => void; result: () => unknown; quantity: {set: (v: number | null) => void};
    };
    c.visible.set(true);
    TestBed.tick();
    c.run();
    expect(a.simulateSale).toHaveBeenLastCalledWith({account_id: 'acc', asset_id: 'ast'});
    expect(c.result()).toBe(result);
    c.quantity.set(3);
    c.run();
    expect(a.simulateSale).toHaveBeenLastCalledWith({account_id: 'acc', asset_id: 'ast', quantity: 3});

    a.simulateSale.mockReturnValue(new (jest.requireActual('rxjs').Observable)((o: {error: (e: unknown) => void}) =>
      o.error({status: 400, error: {message: 'price-unavailable'}})));
    c.run();
    expect((c as unknown as {errorKey: () => string}).errorKey()).toBe('analysis.errors.price-unavailable');
  });
});

describe('AnalysisPositionsComponent / AnalysisRiskComponent / AnalysisOverviewComponent', () => {
  const position = {
    asset_id: 'a1', symbol: 'AIR.PA', name: 'Airbus', market_value: 1200, weight: 0.18, twr: 0.21, volatility: 0.24, score: 72, bucket: 'hold',
    excess_return: 0.13, benchmark: {asset_id: 'b', symbol: '^FCHI', name: 'CAC 40'},
    score_breakdown: [
      {key: 'relative_performance', value: 0.13, points: 30, max_points: 35, detail_key: ''},
      {key: 'mystery', value: null, points: 2, max_points: 5, detail_key: ''},
    ],
  };
  const aliases = {name: (_id: string, name: string) => name, alias: () => undefined};

  function providers(api: object) {
    TestBed.configureTestingModule({
      providers: [AnalysisScopeService, {provide: AnalysisApiService, useValue: api}, {provide: TranslateService, useValue: translateService},
        {provide: AssetAliasService, useValue: aliases}],
    });
  }

  it('should summarise the score on hover and open the explanation dialog', async () => {
    const {AnalysisPositionsComponent} = await import('./analysis-positions.component');
    providers({getPositions: jest.fn().mockReturnValue(of({items: [position]}))});
    const c = TestBed.runInInjectionContext(() => new AnalysisPositionsComponent()) as unknown as {
      scoreSummary: (p: unknown) => string; openScore: (p: unknown) => void; scoreVisible: () => boolean; scorePosition: () => unknown;
    };
    const summary = c.scoreSummary(position);
    expect(summary).toContain('72/100');
    expect(summary).toContain('analysis.score.relative_performance.title 30/35');
    expect(summary).toContain('mystery 2/5');
    expect(c.scoreSummary({...position, score: null})).toBe('analysis.score.not-computable');
    c.openScore(position);
    expect(c.scoreVisible()).toBe(true);
    expect(c.scorePosition()).toBe(position);
  });

  it('should give each bubble a hover card with the position figures', async () => {
    const {AnalysisRiskComponent} = await import('./analysis-risk.component');
    providers({getPositions: jest.fn().mockReturnValue(of({base_currency: 'EUR', items: [position]}))});
    const c = TestBed.runInInjectionContext(() => new AnalysisRiskComponent()) as unknown as {
      ngOnInit: () => void; points: () => {tooltip: {title: string; subtitle: string; rows: {label: string; value: string}[]}}[];
    };
    c.ngOnInit();
    TestBed.tick();
    const t = c.points()[0].tooltip;
    expect(t.title).toBe('AIR.PA');
    expect(t.subtitle).toBe('Airbus');
    expect(t.rows.map(r => r.label)).toEqual(['analysis.positions.twr', 'analysis.positions.volatility', 'analysis.positions.weight',
      'analysis.positions.value', 'analysis.positions.score', 'analysis.positions.vs']);
    expect(t.rows[0].value).toBe('21 %');
    expect(t.rows[4].value).toBe('72 · analysis.buckets.hold');
  });

  it('should name the duplicate assets from the positions', async () => {
    const {AnalysisOverviewComponent} = await import('./analysis-overview.component');
    providers({
      getPositions: jest.fn().mockReturnValue(of({items: [position, {asset_id: 'a2', name: 'Amundi World'}]})),
      getPortfolio: jest.fn().mockReturnValue(of({concentration: {effective_positions: 4.1},
        duplicates: [{asset_a: 'a1', asset_b: 'a2', symbol_a: 'AIR.PA', symbol_b: 'CW8', correlation: 0.99}]})),
    });
    const c = TestBed.runInInjectionContext(() => new AnalysisOverviewComponent()) as unknown as {
      ngOnInit: () => void; duplicates: () => {nameA: string; nameB: string; symbolB: string}[]; roundedEffective: () => number;
    };
    c.ngOnInit();
    TestBed.tick();
    expect(c.duplicates()[0]).toMatchObject({nameA: 'Airbus', nameB: 'Amundi World', symbolB: 'CW8'});
    expect(c.roundedEffective()).toBe(4);
  });
});
