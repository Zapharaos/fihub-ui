import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {BASE_PATH} from '@core/api';
import {AnalysisApiService, analysisErrorKey, invalidTargetDimensions, targetSums} from './analysis-api.service';

const API = 'http://api.test';

describe('AnalysisApiService', () => {
  let service: AnalysisApiService;
  let ctrl: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), {provide: BASE_PATH, useValue: API}],
    });
    service = TestBed.inject(AnalysisApiService);
    ctrl = TestBed.inject(HttpTestingController);
  });

  afterEach(() => ctrl.verify());

  it('should request the positions with the period and the repeatable account_id', () => {
    service.getPositions({accountIds: ['a1', 'a2'], date: '2026-12-10'}, '6M').subscribe();
    const req = ctrl.expectOne(r => r.url === `${API}/api/v1/analysis/positions`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('period')).toBe('6M');
    expect(req.request.params.getAll('account_id')).toEqual(['a1', 'a2']);
    expect(req.request.params.get('date')).toBe('2026-12-10');
    req.flush({items: []});
  });

  it('should request the portfolio without params for the whole scope', () => {
    service.getPortfolio().subscribe();
    const req = ctrl.expectOne(`${API}/api/v1/analysis/portfolio`);
    expect(req.request.params.keys()).toEqual([]);
    req.flush({});
  });

  it('should filter the signals by severity and apply the accounts scope client side', () => {
    let items: {id: string}[] = [];
    service.getSignals({accountIds: ['a1']}, ['critical', 'warning']).subscribe(r => items = r.items);
    const req = ctrl.expectOne(r => r.url === `${API}/api/v1/analysis/signals`);
    expect(req.request.params.getAll('severity')).toEqual(['critical', 'warning']);
    expect(req.request.params.has('account_id')).toBe(false);
    req.flush({items: [{id: 'in', account_id: 'a1'}, {id: 'out', account_id: 'a2'}, {id: 'global'}]});
    expect(items.map(i => i.id)).toEqual(['in', 'global']);
  });

  it('should map the translated error codes of the analysis actions', () => {
    expect(analysisErrorKey({status: 404, error: {message: 'position-not-found'}}, 'fallback')).toBe('analysis.errors.position-not-found');
    expect(analysisErrorKey({status: 400, error: {message: 'targets-invalid'}}, 'fallback')).toBe('analysis.errors.targets-invalid');
    expect(analysisErrorKey({status: 500, error: {message: 'boom'}}, 'fallback')).toBe('fallback');
    expect(analysisErrorKey(null, 'fallback')).toBe('fallback');
  });

  it('should put the settings, the targets and a benchmark override', () => {
    const settings = {underperf_threshold: 0.1, overweight_threshold: 0.15, drawdown_threshold: 0.3, duplicate_correlation: 0.95,
      outperf_threshold: 0.15, idle_cash_threshold: 0.05, notify_critical: true};
    service.updateSettings(settings).subscribe();
    const s = ctrl.expectOne(`${API}/api/v1/analysis/settings`);
    expect(s.request.method).toBe('PUT');
    expect(s.request.body).toEqual(settings);
    s.flush(settings);

    service.updateTargets([{dimension: 'asset_type', key: 'stock', target: 0.5}]).subscribe();
    const t = ctrl.expectOne(`${API}/api/v1/analysis/targets`);
    expect(t.request.method).toBe('PUT');
    expect(t.request.body).toEqual({items: [{dimension: 'asset_type', key: 'stock', target: 0.5}]});
    t.flush({items: []});

    let override: unknown;
    service.setBenchmark('asset-1', null).subscribe(o => override = o);
    const b = ctrl.expectOne(`${API}/api/v1/analysis/benchmarks/asset-1`);
    expect(b.request.method).toBe('PUT');
    expect(b.request.body).toEqual({benchmark_asset_id: null});
    b.flush({asset_id: 'asset-1', benchmark_asset_id: 'b1', is_default: true});
    expect(override).toEqual({asset_id: 'asset-1', benchmark_asset_id: 'b1', is_default: true});
  });

  it('should post the sale simulation and the rebalance', () => {
    service.simulateSale({account_id: 'acc', asset_id: 'ast'}).subscribe();
    const sim = ctrl.expectOne(`${API}/api/v1/analysis/simulate-sale`);
    expect(sim.request.method).toBe('POST');
    expect(sim.request.body).toEqual({account_id: 'acc', asset_id: 'ast'});
    sim.flush({});

    service.rebalance({extra_cash: 100, allow_sales: false, account_ids: ['acc']}).subscribe();
    const reb = ctrl.expectOne(`${API}/api/v1/analysis/rebalance`);
    expect(reb.request.method).toBe('POST');
    expect(reb.request.body).toEqual({extra_cash: 100, allow_sales: false, account_ids: ['acc']});
    reb.flush({moves: [], before: [], after: []});
  });

  it('should sum the targets per dimension and flag the ones above 100 %', () => {
    const items = [
      {dimension: 'asset_type' as const, key: 'stock', target: 0.6},
      {dimension: 'asset_type' as const, key: 'bond', target: 0.4},
      {dimension: 'country' as const, key: 'FR', target: 0.7},
      {dimension: 'country' as const, key: 'US', target: 0.5},
    ];
    expect(targetSums(items)).toEqual({asset_type: 1, country: 1.2});
    expect(invalidTargetDimensions(items)).toEqual(['country']);
  });
});
