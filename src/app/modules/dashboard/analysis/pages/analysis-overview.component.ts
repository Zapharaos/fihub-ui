import {Component, computed, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {takeUntilDestroyed, toObservable} from '@angular/core/rxjs-interop';
import {DecimalPipe} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {SelectButton} from 'primeng/selectbutton';
import {Tooltip} from 'primeng/tooltip';
import {InfoHintComponent} from '@shared/components/info-hint/info-hint.component';
import {AssetAliasService} from '@shared/services/asset-alias.service';
import {catchError, of, switchMap, tap} from 'rxjs';
import {ListSkeletonComponent} from '@shared/components/list-skeleton/list-skeleton.component';
import {StatCardsSkeletonComponent} from '@shared/components/stat-cards-skeleton/stat-cards-skeleton.component';
import {MoneyPipe} from '@shared/pipes/money.pipe';
import {PercentValuePipe} from '@shared/pipes/percent-value.pipe';
import {signClass} from '@shared/utils/portfolio';
import {AnalysisApiService, PortfolioAnalysis} from '../analysis-api.service';
import {dimensionKeyLabel, AnalysisScopeService, str} from '../analysis-utils';
import {AllocationBar, AllocationTargetChartComponent} from '../components/allocation-target-chart.component';

type BreakdownDimension = 'asset_type' | 'country' | 'currency' | 'account_type';

/** Analysis overview: portfolio KPIs, concentration, allocation actual vs target, duplicates. */
@Component({
  selector: 'app-analysis-overview',
  imports: [DecimalPipe, FormsModule, RouterLink, TranslatePipe, Button, SelectButton, Tooltip, InfoHintComponent, ListSkeletonComponent, StatCardsSkeletonComponent,
    MoneyPipe, PercentValuePipe, AllocationTargetChartComponent],
  templateUrl: './analysis-overview.component.html',
})
export class AnalysisOverviewComponent implements OnInit {
  private readonly api = inject(AnalysisApiService);
  private readonly scope = inject(AnalysisScopeService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly scope$ = toObservable(this.scope.scope);

  protected readonly signClass = signClass;
  protected readonly str = str;
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly data = signal<PortfolioAnalysis | undefined>(undefined);
  private readonly aliases = inject(AssetAliasService);
  /** Asset id -> name, from the positions (the duplicates only carry ids and symbols). */
  private readonly names = signal<Record<string, string>>({});
  /** Asset id -> weight in the portfolio. */
  private readonly weights = signal<Record<string, number>>({});
  protected readonly roundedEffective = computed(() => Math.round(this.data()?.concentration?.effective_positions ?? 0));
  /** Duplicate pairs with the display name of each asset (the user's alias, else the asset name). */
  protected readonly duplicates = computed(() => (this.data()?.duplicates ?? []).map(d => ({
    key: `${d.asset_a}|${d.asset_b}`, correlation: d.correlation,
    symbolA: d.symbol_a, symbolB: d.symbol_b,
    nameA: this.aliases.name(d.asset_a, this.names()[d.asset_a]), nameB: this.aliases.name(d.asset_b, this.names()[d.asset_b]),
    weightA: this.weights()[d.asset_a] ?? null, weightB: this.weights()[d.asset_b] ?? null,
    weight: (this.weights()[d.asset_a] ?? 0) + (this.weights()[d.asset_b] ?? 0),
  })));
  protected readonly dimension = signal<BreakdownDimension>('asset_type');
  protected readonly dimensions: BreakdownDimension[] = ['asset_type', 'country', 'currency', 'account_type'];
  protected readonly dimensionOptions = computed(() => this.dimensions.map(d => ({value: d, label: `analysis.dimensions.${d}`})));
  protected readonly lang = computed(() => this.translate.getCurrentLang() || 'en');

  /** Actual weights of the selected dimension, with the target of the drift entries when defined. */
  protected readonly bars = computed<AllocationBar[]>(() => {
    const d = this.data();
    if (!d) {
      return [];
    }
    const dim = this.dimension();
    const targets = new Map((d.target_drift ?? []).filter(t => t.dimension === dim).map(t => [t.key, t.target]));
    const keys = new Set<string>();
    const rows: AllocationBar[] = (d.breakdowns?.[dim] ?? []).map(b => {
      keys.add(b.key);
      return {key: b.key, label: this.label(dim, b.key), actual: b.weight, target: targets.get(b.key) ?? null};
    });
    targets.forEach((target, key) => {
      if (!keys.has(key)) {
        rows.push({key, label: this.label(dim, key), actual: 0, target});
      }
    });
    return rows.sort((a, b) => b.actual - a.actual);
  });

  ngOnInit(): void {
    this.scope$.pipe(
      tap(() => {
        this.loading.set(true);
        this.failed.set(false);
      }),
      tap(scope => this.api.getPositions(scope).pipe(catchError(() => of(undefined))).subscribe(r => {
        this.names.set(Object.fromEntries((r?.items ?? []).map(i => [i.asset_id, i.name])));
        this.weights.set(Object.fromEntries((r?.items ?? []).map(i => [i.asset_id, i.weight ?? 0])));
      })),
      switchMap(scope => this.api.getPortfolio(scope).pipe(catchError(() => {
        this.failed.set(true);
        return of(undefined);
      }))),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(d => {
      this.data.set(d);
      this.loading.set(false);
    });
  }

  protected reload(): void {
    this.scope.accountIds.set([...this.scope.accountIds()]);
  }

  private label(dimension: string, key: string): string {
    return dimensionKeyLabel(dimension, key, k => this.translate.instant(k), this.lang());
  }
}
