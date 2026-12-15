import {EntityAvatarComponent} from '@shared/components/entity-avatar/entity-avatar.component';
import {Component, computed, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {ButtonModule} from 'primeng/button';
import {SelectButton} from 'primeng/selectbutton';
import {TableModule} from 'primeng/table';
import {Tooltip} from 'primeng/tooltip';
import {Menu} from 'primeng/menu';
import {flagUrl} from '@shared/utils/country';
import {MenuItem} from 'primeng/api';
import {catchError, forkJoin, of, Subscription, switchMap, takeWhile, timer} from 'rxjs';
import {
  ModelsAsset,
  ModelsCashFlow,
  ModelsPortfolioAllocation,
  ModelsPortfolioIncome,
  ModelsPortfolioPerformance,
  ModelsPortfolioPositions,
  ModelsPortfolioStatus,
  ModelsPortfolioTopFlop,
  ModelsPortfolioValueSeries,
  ModelsTransaction,
  PortfolioService,
  TransactionsService,
} from '@core/api';
import {AuthService} from '@core/services/auth.service';
import {ListSkeletonComponent} from '@shared/components/list-skeleton/list-skeleton.component';
import {StatCardsSkeletonComponent} from '@shared/components/stat-cards-skeleton/stat-cards-skeleton.component';
import {AssetSelectComponent} from '@shared/components/asset-select/asset-select.component';
import {StackedAreaChartComponent} from '@shared/components/charts/stacked-area-chart.component';
import {LineChartComponent} from '@shared/components/charts/line-chart.component';
import {BarChartComponent} from '@shared/components/charts/bar-chart.component';
import {DecimalAmountPipe} from '@shared/pipes/decimal-amount.pipe';
import {PercentValuePipe} from '@shared/pipes/percent-value.pipe';
import {PeriodSelectorComponent} from '@shared/components/period-selector/period-selector.component';
import {portfolioGroupLabel} from '@shared/utils/portfolio-groups';
import {MoneyPipe} from '@shared/pipes/money.pipe';
import {UtcDatePipe} from '@shared/pipes/utc-date.pipe';
import {transactionTypeLabel, transactionTypeSeverity} from '@shared/utils/transaction-types';
import {BarInput, LineInput, num, StackInput} from '@shared/utils/portfolio-charts';
import {
  monthsAgoStartDay,
  PeriodSelection,
  PORTFOLIO_PERIODS,
  PortfolioPeriod,
  periodGranularity,
  periodStartDay,
  signClass,
} from '@shared/utils/portfolio';
import {AllocationDonutComponent} from './allocation-donut.component';


import {AssetNamePipe} from "@shared/pipes/asset-name.pipe";
import {LocalDatePipe} from "@shared/pipes/local-date.pipe";
import {AssetAliasService} from "@shared/services/asset-alias.service";
import {InfoHintComponent} from "@shared/components/info-hint/info-hint.component";
import {TransactionTypeComponent} from "@shared/components/transaction-type/transaction-type.component";
type SeriesGroup = 'total' | 'account' | 'asset_class' | 'country' | 'currency';
type AllocationGroup = 'asset' | 'account' | 'broker' | 'asset_class' | 'country' | 'currency';

/** Allocation groups of the "group by" menu, in display order. */
export const ALLOCATION_GROUPS: AllocationGroup[] = ['asset_class', 'account', 'broker', 'country', 'currency', 'asset'];

/**
 * Portfolio dashboard: market value over time, allocation, positions, top/flop, income and performance,
 * all computed by the backend from the daily snapshots.
 */
@Component({
  selector: 'app-overview',
  imports: [TransactionTypeComponent, InfoHintComponent, LocalDatePipe, AssetNamePipe, EntityAvatarComponent, 
    FormsModule, RouterLink, TranslatePipe, ButtonModule, SelectButton, TableModule, Tooltip, Menu, PercentValuePipe, PeriodSelectorComponent,
    ListSkeletonComponent, StatCardsSkeletonComponent, UtcDatePipe, DecimalAmountPipe, MoneyPipe, AllocationDonutComponent,
    StackedAreaChartComponent, LineChartComponent, BarChartComponent, AssetSelectComponent,
  ],
  templateUrl: './overview.component.html',
  styleUrl: './overview.component.scss'
})
export class OverviewComponent implements OnInit {
  protected readonly typeLabel = transactionTypeLabel;
  protected readonly typeSeverity = transactionTypeSeverity;
  protected readonly signClass = signClass;

  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly total = signal(0);
  protected readonly recent = signal<ModelsTransaction[]>([]);
  protected readonly status = signal<ModelsPortfolioStatus | undefined>(undefined);
  protected readonly refreshing = signal(false);

  protected readonly positions = signal<ModelsPortfolioPositions | undefined>(undefined);
  protected readonly series = signal<ModelsPortfolioValueSeries | undefined>(undefined);
  protected readonly allocation = signal<ModelsPortfolioAllocation | undefined>(undefined);
  protected readonly performance = signal<ModelsPortfolioPerformance | undefined>(undefined);
  protected readonly topFlop = signal<ModelsPortfolioTopFlop | undefined>(undefined);
  protected readonly income = signal<ModelsPortfolioIncome | undefined>(undefined);
  /** Monthly cash flow of the bank accounts (undefined: not loaded or failed). */
  protected readonly cashFlow = signal<ModelsCashFlow | undefined>(undefined);

  protected readonly seriesLoading = signal(false);
  protected readonly allocationLoading = signal(false);
  protected readonly performanceLoading = signal(false);

  protected period: PortfolioPeriod = '1Y';
  protected seriesGroup: SeriesGroup = 'total';
  protected allocationGroup: AllocationGroup = 'asset_class';
  protected benchmark: ModelsAsset | null = null;

  protected seriesGroupOptions: {label: string; value: SeriesGroup}[] = [];
  protected allocationGroupItems: MenuItem[] = [];

  /** Granularity of the period points (date labels of the charts). */
  protected readonly granularity = signal<'day' | 'week' | 'month'>(periodGranularity('1Y'));

  private pollSub?: Subscription;

  protected readonly firstName = computed(() => this.authService.user()?.first_name?.trim() ?? '');
  protected readonly currency = computed(() => this.status()?.base_currency ?? this.positions()?.base_currency);

  protected readonly seriesInput = computed<StackInput[]>(() => (this.series()?.series ?? []).map(s => ({
    key: s.key ?? '',
    label: this.groupLabel(this.series()?.group_by ?? this.seriesGroup, s.key, s.label),
    points: s.points ?? [],
  })));

  protected readonly allocationItems = computed(() => {
    const group = this.allocation()?.group_by ?? this.allocationGroup;
    return (this.allocation()?.items ?? []).map(i => {
      const image = group === 'country' ? flagUrl(i.key, '20x15') : null;
      let label = this.groupLabel(group, i.key, i.label);
      // an asset: "SYMBOL · Name", with the custom name of the user if any
      const alias = group === 'asset' ? this.aliases.alias(i.key) : undefined;
      if (alias) {
        label = `${(i.label ?? '').split(' · ')[0]} · ${alias}`;
      }
      // the flag picture replaces the flag emoji of the label
      return {id: i.key, label: image ? label.replace(/^[\u{1F1E6}-\u{1F1FF}]{2}\s*/u, '') : label, weight: i.weight, value: i.value, image};
    });
  });

  protected readonly performanceDates = computed(() => (this.performance()?.points ?? []).map(p => p.date ?? ''));
  protected readonly performanceLines = computed<LineInput[]>(() => {
    const points = this.performance()?.points ?? [];
    const lines: LineInput[] = [{key: 'twr', label: this.translateService.instant('dashboard.performance.portfolio'), values: points.map(p => num(p.twr))}];
    if (this.performance()?.benchmark) {
      const b = this.performance()!.benchmark!;
      lines.push({
        key: 'benchmark', label: b.symbol ?? b.name ?? '', dashed: true, color: 'var(--p-amber-500, #f59e0b)',
        values: points.map(p => p.benchmark_twr ? num(p.benchmark_twr) : null),
      });
    }
    return lines;
  });

  protected readonly incomeRows = computed<BarInput[]>(() => (this.income()?.months ?? []).map(m => ({
    label: m.month ?? '', parts: [num(m.dividends), num(m.interest), num(m.staking)],
  })));

  protected readonly cashFlowDates = computed(() => (this.cashFlow()?.months ?? []).map(m => `${m.month}-01`));
  protected readonly cashFlowLines = computed<LineInput[]>(() => {
    const months = this.cashFlow()?.months ?? [];
    const t = (key: string) => this.translateService.instant(key);
    return [
      {key: 'income', label: t('dashboard.bank.income'), color: 'var(--p-green-500, #22c55e)', values: months.map(m => num(m.income))},
      {key: 'expenses', label: t('dashboard.bank.expenses'), color: 'var(--p-red-500, #ef4444)', values: months.map(m => num(m.expenses))},
      {key: 'net', label: t('dashboard.bank.net'), dashed: true, values: months.map(m => num(m.net))},
    ];
  });
  /** No income nor expense over the period. */
  protected readonly cashFlowEmpty = computed(() =>
    (this.cashFlow()?.months ?? []).every(m => num(m.income) === 0 && num(m.expenses) === 0));

  protected readonly shortcuts = [
    {route: '/dashboard/transactions/add', icon: 'pi-plus', title: 'dashboard.shortcuts.add-transaction.title', description: 'dashboard.shortcuts.add-transaction.description'},
    {route: '/dashboard/tax', icon: 'pi-percentage', title: 'tax.title', description: 'dashboard.shortcuts.tax.description'},
    {route: '/dashboard/accounts', icon: 'pi-wallet', title: 'dashboard.shortcuts.accounts.title', description: 'dashboard.shortcuts.accounts.description'},
  ];

  constructor(
    private authService: AuthService,
    private transactionsService: TransactionsService,
    private portfolioService: PortfolioService,
    protected translateService: TranslateService,
  ) {}

  protected get locale(): string {
    return this.translateService.getCurrentLang() || 'en';
  }

  ngOnInit(): void {
    // ?period=7D opens the dashboard on a period (links of the recap messages)
    const period = this.route.snapshot.queryParamMap.get('period') as PortfolioPeriod;
    if (PORTFOLIO_PERIODS.includes(period)) {
      this.period = period;
      this.granularity.set(periodGranularity(period));
    }
    this.buildOptions();
    this.translateService.onLangChange.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.buildOptions());
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.failed.set(false);
    forkJoin({
      recent: this.transactionsService.getTransactions(1, 5, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, '-date'),
      status: this.portfolioService.getPortfolioStatus(),
      positions: this.portfolioService.getPortfolioPositions(),
      topFlop: this.portfolioService.getPortfolioTopFlop(undefined, undefined, this.period, undefined, undefined, 5).pipe(catchError(() => of(undefined))),
      income: this.portfolioService.getPortfolioIncome(undefined, undefined, monthsAgoStartDay(11)).pipe(catchError(() => of(undefined))),
      cashFlow: this.transactionsService.getCashFlow(monthsAgoStartDay(11)).pipe(catchError(() => of(undefined))),
    }).subscribe({
      next: r => {
        this.total.set(r.recent.total ?? 0);
        this.recent.set(r.recent.items ?? []);
        this.status.set(r.status);
        this.positions.set(r.positions);
        this.topFlop.set(r.topFlop);
        this.income.set(r.income);
        this.cashFlow.set(r.cashFlow);
        this.loading.set(false);
        this.loadSeries();
        this.loadAllocation();
        this.loadPerformance();
        if (r.status.pending) {
          this.pollStatus();
        }
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  protected onPeriodChange(selection: PeriodSelection | null): void {
    if (!selection || selection === 'CUSTOM') {
      return;
    }
    const period: PortfolioPeriod = selection;
    this.period = period;
    this.granularity.set(periodGranularity(period));
    this.loadSeries();
    this.loadPerformance();
    this.portfolioService.getPortfolioTopFlop(undefined, undefined, period, undefined, undefined, 5).subscribe({
      next: t => this.topFlop.set(t),
      error: () => this.topFlop.set(undefined),
    });
  }

  protected onSeriesGroupChange(group: SeriesGroup | null): void {
    if (group) {
      this.seriesGroup = group;
      this.loadSeries();
    }
  }

  protected onAllocationGroupChange(group: AllocationGroup | null): void {
    if (group) {
      this.allocationGroup = group;
      this.buildAllocationMenu();
      this.loadAllocation();
    }
  }

  protected onBenchmarkChange(asset: ModelsAsset | null): void {
    this.benchmark = asset;
    this.loadPerformance();
  }

  /** Queues a recomputation of the snapshots and waits for it. */
  protected refresh(): void {
    this.refreshing.set(true);
    this.portfolioService.refreshPortfolio().subscribe({
      next: () => {
        this.status.update(s => ({...s, pending: true}));
        this.pollStatus();
      },
      error: () => this.refreshing.set(false),
    });
  }

  private pollStatus(): void {
    this.refreshing.set(true);
    this.pollSub?.unsubscribe();
    this.pollSub = timer(3000, 3000).pipe(
      switchMap(() => this.portfolioService.getPortfolioStatus()),
      takeWhile(s => !!s.pending, true),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: s => {
        this.status.set(s);
        if (!s.pending) {
          this.refreshing.set(false);
          this.load();
        }
      },
      error: () => this.refreshing.set(false),
    });
  }

  private loadSeries(): void {
    this.seriesLoading.set(true);
    this.portfolioService.getPortfolioSeries(undefined, undefined, periodStartDay(this.period), undefined, this.seriesGroup, periodGranularity(this.period)).subscribe({
      next: s => {
        this.series.set(s);
        this.seriesLoading.set(false);
      },
      error: () => {
        this.series.set(undefined);
        this.seriesLoading.set(false);
      },
    });
  }

  private loadAllocation(): void {
    this.allocationLoading.set(true);
    this.portfolioService.getPortfolioAllocation(undefined, undefined, undefined, this.allocationGroup).subscribe({
      next: a => {
        this.allocation.set(a);
        this.allocationLoading.set(false);
      },
      error: () => {
        this.allocation.set(undefined);
        this.allocationLoading.set(false);
      },
    });
  }

  private loadPerformance(): void {
    this.performanceLoading.set(true);
    this.portfolioService.getPortfolioPerformance(undefined, undefined, this.period, undefined, undefined, this.benchmark?.id, periodGranularity(this.period)).subscribe({
      next: p => {
        this.performance.set(p);
        this.performanceLoading.set(false);
      },
      error: () => {
        this.performance.set(undefined);
        this.performanceLoading.set(false);
      },
    });
  }

  /** Translated label of a group key (asset classes, countries, cash...). */
  private readonly aliases = inject(AssetAliasService);

  private groupLabel(group: string, key?: string, label?: string): string {
    return portfolioGroupLabel(group, key, label, k => this.translateService.instant(k), this.locale);
  }

  private buildOptions(): void {
    this.seriesGroupOptions = (['total', 'asset_class', 'account', 'country', 'currency'] as SeriesGroup[])
      .map(value => ({value, label: this.translateService.instant(`dashboard.group.${value}`)}));
    this.buildAllocationMenu();
  }

  /** "Group by" menu of the allocation card (the current group is checked). */
  private buildAllocationMenu(): void {
    this.allocationGroupItems = ALLOCATION_GROUPS.map(value => ({
      id: value,
      label: this.translateService.instant(`dashboard.group.${value}`),
      icon: value === this.allocationGroup ? 'pi pi-check' : 'pi pi-fw',
      command: () => this.onAllocationGroupChange(value),
    }));
  }
}
