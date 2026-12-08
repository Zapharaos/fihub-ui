import {Component, computed, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {ButtonModule} from 'primeng/button';
import {SelectButton} from 'primeng/selectbutton';
import {TableModule} from 'primeng/table';
import {Tag} from 'primeng/tag';
import {forkJoin} from 'rxjs';
import {ModelsTransaction, ModelsTransactionStats, TransactionsService} from '@core/api';
import {AuthService} from '@core/services/auth.service';
import {ListSkeletonComponent} from '@shared/components/list-skeleton/list-skeleton.component';
import {StatCardsSkeletonComponent} from '@shared/components/stat-cards-skeleton/stat-cards-skeleton.component';
import {DecimalAmountPipe} from '@shared/pipes/decimal-amount.pipe';
import {UtcDatePipe} from '@shared/pipes/utc-date.pipe';
import {toUtcMidnightIso} from '@shared/utils/date';
import {transactionTypeLabel, transactionTypeSeverity} from '@shared/utils/transaction-types';
import {AllocationDonutComponent} from './allocation-donut.component';
import {SeriesChartComponent} from './series-chart.component';

interface Shortcut {
  route: string;
  icon: string;
  title: string;
  description: string;
}

export type PeriodKey = '1m' | '3m' | '6m' | 'ytd' | '1y' | 'all';
export type AllocationMode = 'asset' | 'broker';

export const PERIOD_KEYS: PeriodKey[] = ['1m', '3m', '6m', 'ytd', '1y', 'all'];

/** Start of a period preset as an RFC 3339 instant (midnight UTC of the local day), undefined for "all". */
export function periodFrom(period: PeriodKey, now = new Date()): string | undefined {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  switch (period) {
    case '1m':
      start.setMonth(start.getMonth() - 1);
      break;
    case '3m':
      start.setMonth(start.getMonth() - 3);
      break;
    case '6m':
      start.setMonth(start.getMonth() - 6);
      break;
    case '1y':
      start.setFullYear(start.getFullYear() - 1);
      break;
    case 'ytd':
      start.setMonth(0, 1);
      break;
    default:
      return undefined;
  }
  return toUtcMidnightIso(start);
}

/**
 * Dashboard: KPI tiles, charts, positions and recent transactions.
 * Everything comes from one statistics call (plus the 5 latest transactions); the figures are based on the cost basis
 * because no market price source exists.
 */
@Component({
  selector: 'app-overview',
  imports: [
    FormsModule, RouterLink, TranslatePipe, ButtonModule, SelectButton, TableModule, Tag,
    ListSkeletonComponent, StatCardsSkeletonComponent, UtcDatePipe, DecimalAmountPipe, SeriesChartComponent, AllocationDonutComponent,
  ],
  templateUrl: './overview.component.html',
  styleUrl: './overview.component.scss'
})
export class OverviewComponent implements OnInit {
  protected readonly typeLabel = transactionTypeLabel;
  protected readonly typeSeverity = transactionTypeSeverity;

  protected readonly loading = signal(true);
  protected readonly statsLoading = signal(false);
  protected readonly failed = signal(false);
  protected readonly total = signal(0);
  protected readonly recent = signal<ModelsTransaction[]>([]);
  protected readonly stats = signal<ModelsTransactionStats | undefined>(undefined);

  protected period: PeriodKey = 'all';
  protected currency: string | undefined;
  protected allocationMode: AllocationMode = 'asset';
  protected periodOptions: {label: string; value: PeriodKey}[] = [];
  protected allocationOptions: {label: string; value: AllocationMode}[] = [];

  protected readonly shortcuts: Shortcut[] = [
    {route: '/dashboard/transactions/add', icon: 'pi-plus', title: 'dashboard.shortcuts.add-transaction.title', description: 'dashboard.shortcuts.add-transaction.description'},
    {route: '/dashboard/transactions', icon: 'pi-book', title: 'dashboard.shortcuts.transactions.title', description: 'dashboard.shortcuts.transactions.description'},
    {route: '/dashboard/accounts', icon: 'pi-wallet', title: 'dashboard.shortcuts.accounts.title', description: 'dashboard.shortcuts.accounts.description'},
  ];

  protected readonly firstName = computed(() => this.authService.user()?.first_name?.trim() ?? '');

  constructor(
    private authService: AuthService,
    private transactionsService: TransactionsService,
    protected translateService: TranslateService,
  ) {}

  ngOnInit(): void {
    this.buildOptions();
    this.translateService.onLangChange.subscribe(() => this.buildOptions());

    forkJoin({
      recent: this.transactionsService.getTransactions(1, 5, undefined, undefined, undefined, undefined, undefined, undefined, undefined, '-date'),
      stats: this.transactionsService.getTransactionStats(undefined, undefined, undefined, periodFrom(this.period)),
    }).subscribe({
      next: r => {
        this.total.set(r.recent.total ?? 0);
        this.recent.set(r.recent.items ?? []);
        this.applyStats(r.stats);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  protected onPeriodChange(period: PeriodKey | null): void {
    if (!period) {
      return;
    }
    this.period = period;
    this.loadStats();
  }

  protected onCurrencyChange(currency: string | null): void {
    if (!currency) {
      return;
    }
    this.currency = currency;
    this.loadStats();
  }

  protected currencyOptions(): {label: string; value: string}[] {
    return (this.stats()?.available_currencies ?? []).map(c => ({label: c, value: c}));
  }

  protected allocation() {
    const s = this.stats();
    return (this.allocationMode === 'asset' ? s?.allocation_by_asset : s?.allocation_by_broker) ?? [];
  }

  /** Whether a decimal string is negative (display only). */
  protected isNegative(value?: string): boolean {
    return (value ?? '').startsWith('-');
  }

  private loadStats(): void {
    this.statsLoading.set(true);
    this.transactionsService.getTransactionStats(undefined, undefined, this.currency, periodFrom(this.period)).subscribe({
      next: s => {
        this.applyStats(s);
        this.statsLoading.set(false);
      },
      error: () => this.statsLoading.set(false),
    });
  }

  private applyStats(stats: ModelsTransactionStats): void {
    this.stats.set(stats);
    this.currency = stats.currency;
  }

  private buildOptions(): void {
    this.periodOptions = PERIOD_KEYS.map(value => ({value, label: this.translateService.instant(`dashboard.period.${value}`)}));
    this.allocationOptions = (['asset', 'broker'] as AllocationMode[]).map(value => ({
      value, label: this.translateService.instant(`dashboard.allocation.by-${value}`),
    }));
  }
}
