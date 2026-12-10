import {inject, Injectable} from '@angular/core';
import {map, Observable} from 'rxjs';
import {
  AnalysisBenchmarkOverride,
  AnalysisBenchmarksReport,
  AnalysisBenchmarkUpdate,
  AnalysisScoreComponent,
  AnalysisService,
  AnalysisSettings,
  AnalysisSignalsReport,
  HandlersRebalanceInput,
  HandlersSimulateSaleInput,
} from '@core/api';

export type {AnalysisScoreComponent, AnalysisSettings, AnalysisBenchmarkOverride, AnalysisBenchmarksReport} from '@core/api';

/*
 * Portfolio analysis API (fihub-backend/docs/analysis-contract.md) on top of the generated AnalysisService.
 * Percentages are fractions (0.12 = 12 %), amounts are in the base currency.
 */

export type AnalysisPeriod = '1M' | '3M' | '6M' | '1Y' | 'YTD' | 'ALL';
export type AnalysisBucket = 'reinforce' | 'hold' | 'watch' | 'review';
export type SignalSeverity = 'critical' | 'warning' | 'positive' | 'info';
export type SignalRule = 'underperformance' | 'overweight' | 'deep_drawdown' | 'duplicate' | 'outperformance'
  | 'trim_candidate' | 'idle_cash' | 'target_drift' | 'stale_price';
export type TargetDimension = 'asset_type' | 'country' | 'currency' | 'asset';
export type TaxRegime = 'pfu' | 'pea' | 'pea_closed_5y' | 'assurance_vie' | 'assurance_vie_8y' | 'per' | 'none';

export interface AnalysisScope {
  accountIds?: string[];
  date?: string;
}

export interface BenchmarkRef {
  asset_id: string;
  symbol: string;
  name: string;
  twr?: number | null;
}

export interface PositionAnalysis {
  asset_id: string;
  symbol: string;
  name: string;
  asset_type: string;
  country: string;
  market_value: number;
  weight: number;
  cost_basis: number;
  unrealized_pnl: number;
  unrealized_pnl_pct: number;
  realized_pnl: number;
  income: number;
  fees: number;
  twr: number;
  xirr: number | null;
  total_return: number;
  benchmark: BenchmarkRef | null;
  excess_return: number | null;
  volatility: number;
  max_drawdown: number;
  drawdown_from_high: number;
  beta: number | null;
  sharpe: number | null;
  sortino: number | null;
  yield_on_cost: number | null;
  contribution: number;
  risk_contribution: number;
  score: number | null;
  bucket: AnalysisBucket | null;
  sparkline: number[];
  /** Components of the score (points sum to the score); optional until every backend serves it. */
  score_breakdown?: AnalysisScoreComponent[] | null;
  /** Rule keys of the signals that affected the score (e.g. `deep_drawdown`). */
  score_reasons?: string[] | null;
}


export interface PositionsAnalysis {
  date: string;
  period: AnalysisPeriod;
  base_currency: string;
  items: PositionAnalysis[];
}

export interface BreakdownItem {
  key: string;
  weight: number;
  value: number;
}

export interface TargetDrift {
  dimension: TargetDimension;
  key: string;
  target: number;
  actual: number;
  drift: number;
}

export interface DuplicatePair {
  asset_a: string;
  asset_b: string;
  symbol_a: string;
  symbol_b: string;
  correlation: number;
}

export interface PortfolioAnalysis {
  date: string;
  base_currency: string;
  market_value: number;
  cash: number;
  idle_cash_ratio: number;
  twr: number;
  xirr: number | null;
  volatility: number;
  max_drawdown: number;
  sharpe: number | null;
  concentration: {hhi: number; top1_weight: number; top5_weight: number; effective_positions: number};
  breakdowns: Record<'asset_type' | 'country' | 'currency' | 'account_type', BreakdownItem[]>;
  correlations: {asset_ids: string[]; symbols: string[]; matrix: number[][]};
  duplicates: DuplicatePair[];
  target_drift: TargetDrift[];
}

export interface AnalysisSignal {
  id: string;
  asset_id: string | null;
  account_id: string | null;
  rule: SignalRule;
  severity: SignalSeverity;
  title_key: string;
  params: Record<string, string | number | boolean | null>;
  created_at: string;
  date: string;
}

export interface AllocationTarget {
  dimension: TargetDimension;
  key: string;
  target: number;
}

export interface SimulateSaleResult {
  proceeds: number;
  fees_estimate: number;
  cost_basis: number;
  realized_pnl: number;
  tax: {
    regime: TaxRegime;
    taxable_gain: number;
    income_tax: number;
    social_charges: number;
    total: number;
    notes_keys: string[];
  };
  net_proceeds: number;
  new_weight: number;
}

export interface RebalanceMove {
  account_id: string;
  asset_id: string;
  symbol: string;
  action: 'buy' | 'sell';
  quantity: number;
  amount: number;
  tax_estimate: number;
  reason_key: string;
}

export interface RebalanceAllocation {
  dimension: TargetDimension;
  key: string;
  actual: number;
  target: number;
}

export interface RebalanceResult {
  moves: RebalanceMove[];
  before: RebalanceAllocation[];
  after: RebalanceAllocation[];
  total_tax_estimate: number;
  total_fees_estimate: number;
}

/** Error codes of the analysis actions (render.ErrorResponse `message`) that have a translated message. */
export const ANALYSIS_ERROR_CODES = ['position-not-found', 'account-invalid', 'asset-invalid', 'invalid-quantity', 'price-unavailable',
  'targets-invalid', 'body-invalid'] as const;

/** i18n key of an analysis API error (`analysis.errors.<code>`), `fallback` for an unknown code. */
export function analysisErrorKey(error: unknown, fallback: string): string {
  const code = (error as {error?: {message?: string}} | null)?.error?.message;
  return code && (ANALYSIS_ERROR_CODES as readonly string[]).includes(code) ? `analysis.errors.${code}` : fallback;
}

/**
 * Thin typed facade over the generated {@link AnalysisService}: the generated models have every field optional
 * (swagger), the view types above carry the contract's nullability and enums for the templates.
 */
@Injectable({providedIn: 'root'})
export class AnalysisApiService {
  private readonly api = inject(AnalysisService);

  getPositions(scope?: AnalysisScope, period: AnalysisPeriod = '1Y'): Observable<PositionsAnalysis> {
    return this.api.getAnalysisPositions(ids(scope), scope?.date, period) as Observable<PositionsAnalysis>;
  }

  getPortfolio(scope?: AnalysisScope): Observable<PortfolioAnalysis> {
    return this.api.getAnalysisPortfolio(ids(scope), scope?.date) as Observable<PortfolioAnalysis>;
  }

  /**
   * Signals of the user: the route has no account filter, so the scope is applied here
   * (signals of the scoped accounts + the portfolio-wide ones without account).
   */
  getSignals(scope?: AnalysisScope, severities: SignalSeverity[] = []): Observable<{items: AnalysisSignal[]}> {
    const scoped = scope?.accountIds ?? [];
    return (this.api.getAnalysisSignals(severities.length ? severities : undefined) as Observable<AnalysisSignalsReport>).pipe(
      map(r => ({items: ((r?.items ?? []) as unknown as AnalysisSignal[]).filter(s => !scoped.length || !s.account_id || scoped.includes(s.account_id))})),
    );
  }

  getSettings(): Observable<AnalysisSettings> {
    return this.api.getAnalysisSettings();
  }

  updateSettings(settings: AnalysisSettings): Observable<AnalysisSettings> {
    return this.api.updateAnalysisSettings(settings);
  }

  getBenchmarks(): Observable<AnalysisBenchmarksReport> {
    return this.api.getAnalysisBenchmarks();
  }

  /** Overrides the benchmark of an asset (null = back to the default); returns the resolved override. */
  setBenchmark(assetId: string, benchmarkAssetId: string | null): Observable<AnalysisBenchmarkOverride> {
    return this.api.setAnalysisBenchmark(assetId, {benchmark_asset_id: benchmarkAssetId} as AnalysisBenchmarkUpdate);
  }

  getTargets(): Observable<{items: AllocationTarget[]}> {
    return this.api.getAllocationTargets().pipe(map(r => ({items: (r?.items ?? []) as AllocationTarget[]})));
  }

  updateTargets(items: AllocationTarget[]): Observable<{items: AllocationTarget[]}> {
    return this.api.replaceAllocationTargets({items}).pipe(map(r => ({items: (r?.items ?? []) as AllocationTarget[]})));
  }

  simulateSale(body: HandlersSimulateSaleInput): Observable<SimulateSaleResult> {
    return this.api.simulateSale(body) as Observable<SimulateSaleResult>;
  }

  rebalance(body: HandlersRebalanceInput): Observable<RebalanceResult> {
    return this.api.rebalance(body) as Observable<RebalanceResult>;
  }
}

function ids(scope?: AnalysisScope): string[] | undefined {
  return scope?.accountIds?.length ? scope.accountIds : undefined;
}

/** Sum of the targets per dimension. */
export function targetSums(items: AllocationTarget[]): Record<string, number> {
  return items.reduce<Record<string, number>>((acc, t) => {
    acc[t.dimension] = (acc[t.dimension] ?? 0) + (Number(t.target) || 0);
    return acc;
  }, {});
}

/** Dimensions whose targets sum above 100 % (tolerance for float rounding). */
export function invalidTargetDimensions(items: AllocationTarget[]): string[] {
  return Object.entries(targetSums(items)).filter(([, sum]) => sum > 1 + 1e-9).map(([d]) => d);
}
