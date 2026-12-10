import {Component, computed, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {DecimalPipe} from '@angular/common';
import {takeUntilDestroyed, toObservable} from '@angular/core/rxjs-interop';
import {FormsModule} from '@angular/forms';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {Tooltip} from 'primeng/tooltip';
import {Button} from 'primeng/button';
import {SelectButton} from 'primeng/selectbutton';
import {TableModule} from 'primeng/table';
import {catchError, combineLatest, of, switchMap, tap} from 'rxjs';
import {ListSkeletonComponent} from '@shared/components/list-skeleton/list-skeleton.component';
import {MoneyPipe} from '@shared/pipes/money.pipe';
import {PercentValuePipe} from '@shared/pipes/percent-value.pipe';
import {signClass} from '@shared/utils/portfolio';
import {AnalysisApiService, AnalysisPeriod, PositionAnalysis, PositionsAnalysis} from '../analysis-api.service';
import {AnalysisScopeService, scoreComponentKeys, str} from '../analysis-utils';
import {ScoreDialogComponent} from '../components/score-dialog.component';
import {BucketBadgeComponent} from '../components/bucket-badge.component';
import {SparklineComponent} from '../components/sparkline.component';

export const ANALYSIS_PERIODS: AnalysisPeriod[] = ['1M', '3M', '6M', 'YTD', '1Y', 'ALL'];

/**
 * Loads GET /analysis/positions for the accounts scope and a period; shared by the positions table and the risk / return chart.
 */
export function positionsLoader(host: {loading: (v: boolean) => void; failed: (v: boolean) => void; data: (d: PositionsAnalysis | undefined) => void},
                                period: () => AnalysisPeriod) {
  const api = inject(AnalysisApiService);
  const scope = inject(AnalysisScopeService);
  const destroyRef = inject(DestroyRef);
  const period$ = toObservable(computed(period));
  const scope$ = toObservable(scope.scope);
  return () => combineLatest([scope$, period$]).pipe(
    tap(() => {
      host.loading(true);
      host.failed(false);
    }),
    switchMap(([s, p]) => api.getPositions(s, p).pipe(catchError(() => {
      host.failed(true);
      return of(undefined);
    }))),
    takeUntilDestroyed(destroyRef),
  ).subscribe(d => {
    host.data(d);
    host.loading(false);
  });
}

/** Positions table: score and bucket, excess return vs benchmark, risk metrics, sparklines (sorted by score). */
@Component({
  selector: 'app-analysis-positions',
  imports: [DecimalPipe, FormsModule, TranslatePipe, Button, SelectButton, TableModule, ListSkeletonComponent, MoneyPipe, PercentValuePipe,
    BucketBadgeComponent, SparklineComponent, Tooltip, ScoreDialogComponent],
  templateUrl: './analysis-positions.component.html',
})
export class AnalysisPositionsComponent implements OnInit {
  private readonly scope = inject(AnalysisScopeService);
  private readonly translate = inject(TranslateService);
  protected readonly scoreVisible = signal(false);
  protected readonly scorePosition = signal<PositionAnalysis | null>(null);
  protected readonly signClass = signClass;
  protected readonly str = str;
  protected readonly periods = ANALYSIS_PERIODS.map(p => ({value: p, label: `analysis.periods.${p}`}));
  protected readonly period = signal<AnalysisPeriod>('1Y');
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly data = signal<PositionsAnalysis | undefined>(undefined);
  /** Rows with a sortable score (nulls last when sorting by score descending). */
  protected readonly rows = computed(() => (this.data()?.items ?? []).map(i => ({...i, benchmark_symbol: i.benchmark?.symbol ?? ''})));

  private readonly start = positionsLoader({
    loading: v => this.loading.set(v), failed: v => this.failed.set(v), data: d => this.data.set(d),
  }, () => this.period());

  ngOnInit(): void {
    this.start();
  }

  /** Short hover summary of a score: bucket, then the strongest components (or a hint to click). */
  protected scoreSummary(p: PositionAnalysis): string {
    const t = (k: string, params?: object) => this.translate.instant(k, params);
    if (p.score === null) {
      return t('analysis.score.not-computable');
    }
    const head = `${t('analysis.score.label')} ${p.score}/100 · ${t('analysis.buckets.' + (p.bucket ?? 'none'))}`;
    const parts = [...(p.score_breakdown ?? [])]
      .sort((a, b) => Math.abs((b.points ?? 0) - (b.max_points ?? 0) / 2) - Math.abs((a.points ?? 0) - (a.max_points ?? 0) / 2))
      .slice(0, 3)
      .map(c => `${scoreComponentKeys(c.key).known ? t(scoreComponentKeys(c.key).title) : c.key} ${Math.round(c.points ?? 0)}/${Math.round(c.max_points ?? 0)}`);
    return [head, ...parts, t('analysis.score.click-hint')].join('\n');
  }

  protected openScore(p: PositionAnalysis): void {
    this.scorePosition.set(p);
    this.scoreVisible.set(true);
  }

  /** Re-emits the scope so the loader requests again. */
  protected retry(): void {
    this.scope.accountIds.set([...this.scope.accountIds()]);
  }
}
