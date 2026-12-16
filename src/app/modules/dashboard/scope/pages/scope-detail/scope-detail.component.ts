import {BackLinkDirective} from "@shared/directives/back-link.directive";
import {Component, computed, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {catchError, forkJoin, map, Observable, of, switchMap} from 'rxjs';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {SelectButton} from 'primeng/selectbutton';
import {Skeleton} from 'primeng/skeleton';
import {Tag} from 'primeng/tag';
import {TableModule} from 'primeng/table';
import {Tabs, TabList, Tab, TabPanels, TabPanel} from 'primeng/tabs';
import {
  AccountsService,
  BrokerService,
  ModelsAccount,
  ModelsPortfolioPerformance,
  ModelsPortfolioPositions,
  ModelsPortfolioSummary,
  ModelsPortfolioValueSeries,
  ModelsSyncRun,
  ModelsSyncSettings,
  ModelsTransaction,
  PortfolioService,
  SyncService,
  TransactionsService,
} from '@core/api';
import {AccountWithImage, BrokerImageService, BrokerWithImage} from '@shared/services/broker-image.service';
import {NotificationService} from '@shared/services/notification.service';
import {handleErrors} from '@shared/utils/errors';
import {MoneyPipe} from '@shared/pipes/money.pipe';
import {DecimalAmountPipe} from '@shared/pipes/decimal-amount.pipe';
import {PercentValuePipe} from '@shared/pipes/percent-value.pipe';
import {PeriodSelectorComponent} from '@shared/components/period-selector/period-selector.component';
import {portfolioGroupLabel} from '@shared/utils/portfolio-groups';
import {UtcDatePipe} from '@shared/pipes/utc-date.pipe';
import {LineChartComponent} from '@shared/components/charts/line-chart.component';
import {StackedAreaChartComponent} from '@shared/components/charts/stacked-area-chart.component';
import {EntityAvatarComponent} from '@shared/components/entity-avatar/entity-avatar.component';
import {LineInput, num, StackInput} from '@shared/utils/portfolio-charts';
import {signClass} from '@shared/utils/portfolio';
import {accountTypeLabel} from '@shared/utils/accounts';
import {transactionTypeLabel, transactionTypeSeverity} from '@shared/utils/transaction-types';
import {SyncRunsTableComponent} from '@modules/dashboard/sync/components/sync-runs-table.component';
import {SyncStatusTagComponent} from '@modules/dashboard/sync/components/sync-status-tag.component';
import {formatDuration, SYNC_RUNS_PAGE_SIZE} from '@modules/dashboard/sync/utils/sync-runs';
import {
  CHART_GRANULARITIES,
  ChartGranularity,
  ChartMetric,
  ChartPeriod,
  chartRange,
  ChartType,
  resolveGranularity
} from '../../utils/scope-chart';


import {AssetNamePipe} from "@shared/pipes/asset-name.pipe";
import {InfoHintComponent} from "@shared/components/info-hint/info-hint.component";
import {TransactionTypeComponent} from "@shared/components/transaction-type/transaction-type.component";
import {AccountActionsComponent} from "@modules/dashboard/accounts/components/account-actions/account-actions.component";
export type ScopeKind = 'account' | 'broker';

import {TransactionExportDialogComponent} from "@modules/dashboard/transactions/components/export-dialog/export-dialog.component";

/** Detail of an account or a broker: KPIs, value / performance chart, positions, recent transactions, sync (accounts). */
@Component({
  selector: 'app-scope-detail',
  imports: [TransactionExportDialogComponent, TransactionTypeComponent, InfoHintComponent, AssetNamePipe, BackLinkDirective, 
    FormsModule, RouterLink, TranslatePipe, Button, SelectButton, Skeleton, PercentValuePipe, PeriodSelectorComponent, Tag, TableModule,
    Tabs, TabList, Tab, TabPanels, TabPanel, MoneyPipe, DecimalAmountPipe, UtcDatePipe, LineChartComponent, StackedAreaChartComponent,
    EntityAvatarComponent, SyncRunsTableComponent, SyncStatusTagComponent, AccountActionsComponent,
  ],
  templateUrl: './scope-detail.component.html',
})
export class ScopeDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly portfolioService = inject(PortfolioService);
  private readonly transactionsService = inject(TransactionsService);
  private readonly accountsService = inject(AccountsService);
  private readonly brokerService = inject(BrokerService);
  private readonly syncService = inject(SyncService);
  private readonly brokerImageService = inject(BrokerImageService);
  private readonly notificationService = inject(NotificationService);
  private readonly translateService = inject(TranslateService);

  protected readonly signClass = signClass;
  protected readonly accountTypeLabel = accountTypeLabel;
  protected readonly typeLabel = transactionTypeLabel;
  protected readonly typeSeverity = transactionTypeSeverity;
  protected readonly duration = formatDuration;
  protected readonly locale = this.translateService.getCurrentLang() ?? 'en';
  protected readonly today = new Date();

  protected kind: ScopeKind = 'account';
  protected id = '';
  protected exportVisible = false;

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly summary = signal<ModelsPortfolioSummary | undefined>(undefined);
  protected readonly baseCurrency = signal<string | undefined>(undefined);
  protected readonly account = signal<ModelsAccount | undefined>(undefined);
  protected readonly broker = signal<BrokerWithImage | undefined>(undefined);
  /** Broker page: its accounts summaries. */
  protected readonly accounts = signal<ModelsPortfolioSummary[]>([]);

  // Chart
  protected period: ChartPeriod = '1Y';
  protected customRange: Date[] | null = null;
  protected granularity: ChartGranularity = 'auto';
  protected metric: ChartMetric = 'value';
  protected chartType: ChartType = 'area';
  protected readonly metricOptions = [{v: 'value', l: 'scope.chart.metric.value'}, {v: 'performance', l: 'scope.chart.metric.performance'}];
  protected readonly chartTypeOptions = [{v: 'line', i: 'pi-chart-line'}, {v: 'area', i: 'pi-wave-pulse'}, {v: 'stacked', i: 'pi-chart-bar'}];
  protected readonly chartTypeOptionsPerf = this.chartTypeOptions.slice(0, 2);
  /** Granularity of the loaded points (date labels of the chart). */
  protected readonly usedGranularity = signal<'day' | 'week' | 'month'>('day');
  protected readonly granularityOptions = CHART_GRANULARITIES.map(value => ({value, label: `scope.chart.granularity.${value}`}));
  protected readonly chartLoading = signal(false);
  protected readonly series = signal<ModelsPortfolioValueSeries | undefined>(undefined);
  protected readonly performance = signal<ModelsPortfolioPerformance | undefined>(undefined);

  // Tabs
  protected readonly positions = signal<ModelsPortfolioPositions | undefined>(undefined);
  protected readonly positionsLoading = signal(true);
  protected readonly transactions = signal<ModelsTransaction[]>([]);
  protected readonly transactionsTotal = signal(0);
  protected readonly transactionsLoading = signal(true);
  protected readonly syncSettings = signal<ModelsSyncSettings | undefined>(undefined);
  protected readonly runs = signal<ModelsSyncRun[]>([]);
  protected readonly runsTotal = signal(0);
  protected readonly runsLoading = signal(false);
  protected runsPage = 1;
  protected runsPageSize = SYNC_RUNS_PAGE_SIZE;
  protected tab = 'positions';

  protected readonly currency = computed(() => this.baseCurrency());
  protected readonly title = computed(() => this.kind === 'account'
    ? this.account()?.name ?? this.summary()?.name ?? ''
    : this.broker()?.name ?? this.summary()?.name ?? '');
  /** The account with its broker image (actions and edit dialog). */
  protected readonly accountWithImage = computed(() => {
    const account = this.account();
    return account ? {...account, broker: this.broker() ?? account.broker} as AccountWithImage : null;
  });
  /** Synchronized account: API-key / address provider, or bank connection (Enable Banking). */
  protected readonly hasSync = computed(() => this.kind === 'account' && (!!this.account()?.sync_provider || !!this.account()?.bank_connection_id));
  protected readonly syncProvider = computed(() => this.account()?.sync_provider || (this.account()?.bank_connection_id ? 'enablebanking' : ''));

  protected readonly valueDates = computed(() => (this.series()?.series?.[0]?.points ?? []).map(p => p.date ?? ''));
  protected readonly valueLines = computed<LineInput[]>(() => {
    const s = this.series()?.series ?? [];
    if (!s.length) return [];
    // Total of every series per date (the stacked view groups the series)
    const dates = this.valueDates();
    const totals = dates.map((_, i) => s.reduce((sum, serie) => sum + num(serie.points?.[i]?.value), 0));
    const invested = dates.map((_, i) => s.reduce((sum, serie) => sum + num(serie.points?.[i]?.net_invested), 0));
    return [
      {key: 'value', label: this.translateService.instant('scope.chart.value'), values: totals},
      {key: 'invested', label: this.translateService.instant('scope.chart.invested'), values: invested, dashed: true, color: '#94a3b8'},
    ];
  });
  protected readonly stackSeries = computed<StackInput[]>(() => {
    const group = this.series()?.group_by ?? 'total';
    return (this.series()?.series ?? []).map(s => ({
      key: s.key ?? '',
      label: portfolioGroupLabel(group, s.key, s.label, k => this.translateService.instant(k), this.locale),
      points: s.points ?? [],
    }));
  });
  protected readonly perfDates = computed(() => (this.performance()?.points ?? []).map(p => p.date ?? ''));
  protected readonly perfLines = computed<LineInput[]>(() => [{
    key: 'twr', label: 'TWR', values: (this.performance()?.points ?? []).map(p => num(p.twr)),
  }]);

  ngOnInit(): void {
    this.route.data.pipe(
      switchMap(data => this.route.paramMap.pipe(map(params => ({kind: (data['kind'] ?? 'account') as ScopeKind, id: params.get('id') ?? ''})))),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(({kind, id}) => {
      this.kind = kind;
      this.id = id;
      this.tab = 'positions';
      this.load();
    });
  }

  private get accountIds(): string[] | undefined {
    return this.kind === 'account' ? [this.id] : undefined;
  }

  private get brokerIds(): string[] | undefined {
    return this.kind === 'broker' ? [this.id] : undefined;
  }

  protected load(): void {
    this.loading.set(true);
    this.failed.set(false);
    const summary$: Observable<{summary?: ModelsPortfolioSummary; base?: string; accounts: ModelsPortfolioSummary[]}> = this.kind === 'account'
      ? this.portfolioService.getPortfolioAccountSummary(this.id).pipe(map(summary => ({summary, base: undefined, accounts: []})))
      : forkJoin({
        brokers: this.portfolioService.getPortfolioBrokerSummaries(undefined, [this.id]),
        accounts: this.portfolioService.getPortfolioAccountSummaries(undefined, [this.id]).pipe(catchError(() => of({items: []}))),
      }).pipe(map(r => ({summary: r.brokers.items?.find(i => i.id === this.id) ?? r.brokers.items?.[0], base: r.brokers.base_currency, accounts: r.accounts.items ?? []})));
    const entity$ = this.kind === 'account'
      ? this.accountsService.getAccount(this.id).pipe(
        switchMap(account => this.brokerImageService.getBrokerWithImage(account.broker).pipe(map(broker => ({account, broker})))))
      : this.brokerService.getBroker(this.id).pipe(
        switchMap(b => this.brokerImageService.getBrokerWithImage(b)),
        map(broker => ({account: undefined, broker})));

    forkJoin({s: summary$, e: entity$}).subscribe({
      next: ({s, e}) => {
        this.summary.set(s.summary);
        this.accounts.set(s.accounts);
        this.account.set(e.account);
        this.broker.set(e.broker);
        this.baseCurrency.set(s.base);
        this.loading.set(false);
        this.loadChart();
        this.loadPositions();
        this.loadTransactions();
        if (this.hasSync()) {
          this.loadSync();
        }
      },
      error: error => {
        this.loading.set(false);
        this.failed.set(true);
        handleErrors(error, this.notificationService);
      },
    });
  }

  // Chart

  protected onChartOption(): void {
    // the performance chart has no stacked view
    if (this.metric === 'performance' && this.chartType === 'stacked') {
      this.chartType = 'area';
    }
    this.loadChart();
  }

  protected loadChart(): void {
    const range = chartRange(this.period, this.customRange);
    const granularity = resolveGranularity(this.granularity, range, this.summary()?.first_date);
    this.usedGranularity.set(granularity);
    this.chartLoading.set(true);
    if (this.metric === 'performance') {
      const period = this.period === 'CUSTOM' ? 'CUSTOM' : this.period;
      this.portfolioService.getPortfolioPerformance(this.accountIds, this.brokerIds, period,
        this.period === 'CUSTOM' ? range.from : undefined, this.period === 'CUSTOM' ? range.to : undefined, undefined, granularity)
        .subscribe({
          next: p => {
            this.performance.set(p);
            this.baseCurrency.set(this.baseCurrency() ?? p.base_currency);
            this.chartLoading.set(false);
          },
          error: () => {
            this.performance.set(undefined);
            this.chartLoading.set(false);
          },
        });
      return;
    }
    const groupBy = this.chartType === 'stacked' ? (this.kind === 'broker' ? 'account' : 'asset_class') : 'total';
    this.portfolioService.getPortfolioSeries(this.accountIds, this.brokerIds, range.from, range.to, groupBy, granularity).subscribe({
      next: s => {
        this.series.set(s);
        this.baseCurrency.set(this.baseCurrency() ?? s.base_currency);
        this.chartLoading.set(false);
      },
      error: () => {
        this.series.set(undefined);
        this.chartLoading.set(false);
      },
    });
  }

  // Tabs

  private loadPositions(): void {
    this.positionsLoading.set(true);
    this.portfolioService.getPortfolioPositions(this.accountIds, this.brokerIds).subscribe({
      next: p => {
        this.positions.set(p);
        this.baseCurrency.set(this.baseCurrency() ?? p.base_currency);
        this.positionsLoading.set(false);
      },
      error: () => {
        this.positions.set(undefined);
        this.positionsLoading.set(false);
      },
    });
  }

  private loadTransactions(): void {
    this.transactionsLoading.set(true);
    this.transactionsService.getTransactions(1, 10, this.accountIds, this.brokerIds, undefined, undefined, undefined, undefined,
      undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, '-date').subscribe({
      next: page => {
        this.transactions.set(page.items ?? []);
        this.transactionsTotal.set(page.total ?? 0);
        this.transactionsLoading.set(false);
      },
      error: () => {
        this.transactions.set([]);
        this.transactionsLoading.set(false);
      },
    });
  }

  private loadSync(): void {
    this.syncService.getAccountSync(this.id).pipe(catchError(() => of(undefined))).subscribe(s => this.syncSettings.set(s));
    this.loadRuns();
  }

  protected loadRuns(): void {
    this.runsLoading.set(true);
    this.syncService.listAccountSyncRuns(this.id, undefined, undefined, undefined, undefined, undefined, this.runsPage, this.runsPageSize)
      .subscribe({
        next: page => {
          this.runs.set(page.items ?? []);
          this.runsTotal.set(page.total ?? 0);
          this.runsLoading.set(false);
        },
        error: () => {
          this.runs.set([]);
          this.runsLoading.set(false);
        },
      });
  }

  protected onRunsPage(event: {page: number; pageSize: number}): void {
    this.runsPage = event.page;
    this.runsPageSize = event.pageSize;
    this.loadRuns();
  }

  /** The account was deleted from the header menu: back to the list. */
  protected onAccountDeleted(): void {
    this.router.navigate(['/dashboard/accounts']);
  }

  protected openRun(run: ModelsSyncRun): void {
    this.router.navigate(['/dashboard/sync', run.id]);
  }

  protected openTransaction(t: ModelsTransaction): void {
    this.router.navigate(['/dashboard/transactions', t.id]);
  }

  protected transactionsQuery(): Record<string, string> {
    return this.kind === 'account' ? {account_id: this.id} : {broker_id: this.id};
  }
}
