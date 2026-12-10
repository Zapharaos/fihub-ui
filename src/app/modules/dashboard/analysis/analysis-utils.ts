import {computed, Injectable, signal} from '@angular/core';
import {ModelsAccount} from '@core/api';
import {accountTypeLabel} from '@shared/utils/accounts';
import {portfolioGroupLabel} from '@shared/utils/portfolio-groups';
import {formatPercent} from '@shared/utils/portfolio';
import {AnalysisBucket, AnalysisSignal, SignalSeverity} from './analysis-api.service';

/** Severity display order of the signals list. */
export const SEVERITY_ORDER: SignalSeverity[] = ['critical', 'warning', 'positive', 'info'];

/** PrimeNG tag severity of a bucket badge. */
export function bucketSeverity(bucket: AnalysisBucket | null | undefined): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
  switch (bucket) {
    case 'reinforce': return 'success';
    case 'hold': return 'info';
    case 'watch': return 'warn';
    case 'review': return 'danger';
    default: return 'secondary';
  }
}

/** PrimeNG tag / message severity of a signal severity. */
export function signalSeverity(severity: SignalSeverity): 'danger' | 'warn' | 'success' | 'info' {
  return ({critical: 'danger', warning: 'warn', positive: 'success', info: 'info'} as const)[severity] ?? 'info';
}

/** Params that are not fractions: amounts, counts, durations, prices. */
const NON_RATIO_PARAM = /amount|value|cash|count|days|price|positions|quantity/i;

/**
 * Formats the params of a signal for the i18n interpolation: numeric params are fractions (contract) and are
 * shown as percentages, except amounts / counts recognised by their name; strings are kept as is.
 */
export function formatSignalParams(params: AnalysisSignal['params'] | null | undefined, locale: string): Record<string, string> {
  const out: Record<string, string> = {};
  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (typeof value === 'number') {
      out[key] = NON_RATIO_PARAM.test(key)
        ? new Intl.NumberFormat(locale, {maximumFractionDigits: 2}).format(value)
        : formatPercent(value, locale, 'ratio', 1) || String(value);
    } else {
      out[key] = value === null || value === undefined ? '—' : String(value);
    }
  });
  return out;
}

/** Groups the signals by severity, in display order, dropping empty groups. */
export function groupSignals(items: AnalysisSignal[]): {severity: SignalSeverity; items: AnalysisSignal[]}[] {
  return SEVERITY_ORDER
    .map(severity => ({severity, items: items.filter(s => s.severity === severity)}))
    .filter(g => g.items.length > 0);
}

/** Description key of a signal, derived from its title key (`...underperformance.title` → `...underperformance.description`). */
export function signalDescriptionKey(titleKey: string): string {
  return titleKey.replace(/\.title$/, '.description');
}

/** Polyline points of a sparkline in a `width` x `height` box. */
export function sparklinePoints(values: number[] | null | undefined, width = 80, height = 24): string {
  const v = (values ?? []).filter(x => Number.isFinite(x));
  if (v.length < 2) {
    return '';
  }
  const min = Math.min(...v);
  const max = Math.max(...v);
  const span = max - min || 1;
  return v.map((x, i) => `${(i / (v.length - 1) * width).toFixed(1)},${(height - (x - min) / span * height).toFixed(1)}`).join(' ');
}

/** Accounts scope of the analysis pages, shared by the shell (selector) and the pages (requests). */
@Injectable()
export class AnalysisScopeService {
  readonly accountIds = signal<string[]>([]);
  readonly accounts = signal<ModelsAccount[]>([]);
  readonly scope = computed(() => ({accountIds: this.accountIds()}));
}

/** Number to the decimal string expected by the shared pipes (`money`, `signClass`). */
export function str(value: number | null | undefined): string | null {
  return value === null || value === undefined || !Number.isFinite(value) ? null : String(value);
}

/**
 * Label of an allocation key for a dimension: asset types / countries through the shared portfolio labels,
 * account types through their i18n key, assets through `assetLabels` (id -> symbol), else the key.
 */
export function dimensionKeyLabel(dimension: string, key: string, translate: (k: string) => string, lang: string,
                                  assetLabels: Record<string, string> = {}): string {
  switch (dimension) {
    case 'asset_type':
      return portfolioGroupLabel('asset_class', key, key, translate, lang);
    case 'country':
      return portfolioGroupLabel('country', key, key, translate, lang);
    case 'account_type': {
      const k = accountTypeLabel(key);
      const v = translate(k);
      return v && v !== k ? v : key;
    }
    case 'asset':
      return assetLabels[key] ?? key;
    default:
      return key;
  }
}

/** Known score components (others are shown with their raw key). */
export const SCORE_COMPONENTS = ['relative_performance', 'risk_adjusted', 'concentration', 'trend', 'drawdown'];

/** Bucket thresholds of the score (backend internal/analysis/score.go). */
export const BUCKET_THRESHOLDS = {reinforce: 70, hold: 50, watch: 35};

/** Progress (0-100) of a score component, its points out of its maximum. */
export function componentProgress(points: number | null | undefined, maxPoints: number | null | undefined): number {
  points = points ?? 0;
  maxPoints = maxPoints ?? 0;
  return maxPoints > 0 ? Math.max(0, Math.min(100, points / maxPoints * 100)) : 0;
}

/** i18n keys of a score component, falling back to a generic text for an unknown key. */
export function scoreComponentKeys(key: string | null | undefined): {title: string; description: string; known: boolean} {
  const known = !!key && SCORE_COMPONENTS.includes(key);
  return known
    ? {title: `analysis.score.${key}.title`, description: `analysis.score.${key}.description`, known}
    : {title: 'analysis.score.unknown.title', description: 'analysis.score.unknown.description', known};
}

/** Raw value of a score component: a percentage for the return / weight criteria, a number for the Sharpe ratio. */
export function formatComponentValue(key: string | null | undefined, value: number | null | undefined, locale: string): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '';
  }
  return key === 'risk_adjusted'
    ? new Intl.NumberFormat(locale, {maximumFractionDigits: 2}).format(value)
    : formatPercent(value, locale, 'ratio', 1);
}
