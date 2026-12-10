import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {SelectButton} from 'primeng/selectbutton';
import {AssetAliasService} from '@shared/services/asset-alias.service';
import {formatDecimal} from '@shared/utils/decimal';
import {formatPercent} from '@shared/utils/portfolio';
import {ListSkeletonComponent} from '@shared/components/list-skeleton/list-skeleton.component';
import {AnalysisPeriod, PositionsAnalysis} from '../analysis-api.service';
import {RiskScatterComponent, ScatterPoint} from '../components/risk-scatter.component';
import {ANALYSIS_PERIODS, positionsLoader} from './analysis-positions.component';

/** Risk / return chart of the positions: x = volatility, y = TWR, bubble size = weight. */
@Component({
  selector: 'app-analysis-risk',
  imports: [FormsModule, TranslatePipe, SelectButton, ListSkeletonComponent, RiskScatterComponent],
  template: `
    <section class="rounded-xl border border-surface-200 dark:border-surface-800 p-5 flex flex-col gap-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-col gap-1">
          <h2 class="text-base font-semibold m-0">{{ 'analysis.risk.title' | translate }}</h2>
          <p class="text-xs text-surface-500 m-0">{{ 'analysis.risk.hint' | translate }}</p>
        </div>
        <p-selectbutton size="small" [options]="periods" optionValue="value" [allowEmpty]="false" [ngModel]="period()" (ngModelChange)="period.set($event)">
          <ng-template #item let-o>{{ o.label | translate }}</ng-template>
        </p-selectbutton>
      </div>
      @if (loading()) {
        <app-list-skeleton [rows]="6" />
      } @else if (failed()) {
        <p class="text-sm text-surface-500 m-0">{{ 'analysis.error' | translate }}</p>
      } @else if (points().length === 0) {
        <p class="text-sm text-surface-500 m-0">{{ 'analysis.positions.empty' | translate }}</p>
      } @else {
        <app-risk-scatter [points]="points()" [locale]="lang()" [ariaLabel]="'analysis.risk.title' | translate"
                          [xLabel]="'analysis.positions.volatility' | translate" [yLabel]="'analysis.positions.twr' | translate" />
      }
    </section>
  `,
})
export class AnalysisRiskComponent implements OnInit {
  private readonly translate = inject(TranslateService);
  private readonly aliases = inject(AssetAliasService);
  protected readonly periods = ANALYSIS_PERIODS.map(p => ({value: p, label: `analysis.periods.${p}`}));
  protected readonly period = signal<AnalysisPeriod>('1Y');
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly data = signal<PositionsAnalysis | undefined>(undefined);
  protected readonly lang = computed(() => this.translate.getCurrentLang() || 'en');
  protected readonly points = computed<ScatterPoint[]>(() => {
    const lang = this.lang();
    const currency = this.data()?.base_currency;
    const t = (k: string, params?: object) => this.translate.instant(k, params);
    const pct = (v: number | null | undefined) => formatPercent(v, lang, 'ratio', 1) || '—';
    return (this.data()?.items ?? []).map(p => ({
      id: p.asset_id, label: p.symbol, x: p.volatility, y: p.twr, size: p.weight, bucket: p.bucket,
      tooltip: {
        title: p.symbol,
        subtitle: this.aliases.name(p.asset_id, p.name),
        rows: [
          {label: t('analysis.positions.twr'), value: pct(p.twr)},
          {label: t('analysis.positions.volatility'), value: pct(p.volatility)},
          {label: t('analysis.positions.weight'), value: pct(p.weight)},
          {label: t('analysis.positions.value'), value: formatDecimal(String(p.market_value), lang, currency, undefined, 2) || '—'},
          {label: t('analysis.positions.score'), value: p.score === null ? '—' : `${p.score} · ${t('analysis.buckets.' + (p.bucket ?? 'none'))}`},
          {label: p.benchmark ? t('analysis.positions.vs', {benchmark: p.benchmark.name || p.benchmark.symbol}) : t('analysis.positions.excess'),
            value: pct(p.excess_return)},
        ],
      },
    }));
  });

  private readonly start = positionsLoader({
    loading: v => this.loading.set(v), failed: v => this.failed.set(v), data: d => this.data.set(d),
  }, () => this.period());

  ngOnInit(): void {
    this.start();
  }
}
