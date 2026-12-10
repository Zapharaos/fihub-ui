import {Component, computed, inject, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {InputNumber} from 'primeng/inputnumber';
import {Message} from 'primeng/message';
import {TableModule} from 'primeng/table';
import {Tag} from 'primeng/tag';
import {ToggleSwitch} from 'primeng/toggleswitch';
import {MoneyPipe} from '@shared/pipes/money.pipe';
import {PercentValuePipe} from '@shared/pipes/percent-value.pipe';
import {DecimalAmountPipe} from '@shared/pipes/decimal-amount.pipe';
import {AnalysisApiService, RebalanceResult} from '../analysis-api.service';
import {AnalysisScopeService, dimensionKeyLabel, str} from '../analysis-utils';

export interface DriftRow {
  dimension: string;
  key: string;
  label: string;
  target: number;
  before: number;
  after: number | null;
  driftBefore: number;
  driftAfter: number | null;
}

/** Joins the before / after allocations of a rebalance proposal per (dimension, key). */
export function driftRows(result: RebalanceResult | undefined, label: (dimension: string, key: string) => string): DriftRow[] {
  if (!result) {
    return [];
  }
  const after = new Map((result.after ?? []).map(a => [`${a.dimension}|${a.key}`, a]));
  return (result.before ?? []).map(b => {
    const a = after.get(`${b.dimension}|${b.key}`);
    return {
      dimension: b.dimension, key: b.key, label: label(b.dimension, b.key), target: b.target, before: b.actual,
      after: a ? a.actual : null, driftBefore: b.actual - b.target, driftAfter: a ? a.actual - a.target : null,
    };
  });
}

/** Rebalancing proposal towards the allocation targets: cash first, optional sales, tax estimate (indicative). */
@Component({
  selector: 'app-analysis-rebalance',
  imports: [FormsModule, TranslatePipe, Button, InputNumber, Message, TableModule, Tag, ToggleSwitch, MoneyPipe, PercentValuePipe, DecimalAmountPipe],
  templateUrl: './analysis-rebalance.component.html',
})
export class AnalysisRebalanceComponent {
  private readonly api = inject(AnalysisApiService);
  private readonly scope = inject(AnalysisScopeService);
  private readonly translate = inject(TranslateService);

  protected readonly str = str;
  protected extraCash = 0;
  protected allowSales = false;
  protected readonly loading = signal(false);
  protected readonly failed = signal(false);
  protected readonly result = signal<RebalanceResult | undefined>(undefined);
  protected readonly rows = computed(() => driftRows(this.result(), (d, k) =>
    dimensionKeyLabel(d, k, key => this.translate.instant(key), this.translate.getCurrentLang() || 'en',
      Object.fromEntries((this.result()?.moves ?? []).map(m => [m.asset_id, m.symbol])))));

  protected run(): void {
    this.loading.set(true);
    this.failed.set(false);
    const ids = this.scope.accountIds();
    this.api.rebalance({extra_cash: this.extraCash || 0, allow_sales: this.allowSales, ...(ids.length ? {account_ids: ids} : {})}).subscribe({
      next: r => {
        this.result.set(r);
        this.loading.set(false);
      },
      error: () => {
        this.result.set(undefined);
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  protected accountName(id: string): string {
    return this.scope.accounts().find(a => a.id === id)?.name ?? '';
  }
}
