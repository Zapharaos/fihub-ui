import {utcIsoToTime} from "@shared/utils/date";
import {Component, DestroyRef, OnInit} from '@angular/core';
import {takeUntilDestroyed} from "@angular/core/rxjs-interop";
import {FormsModule} from "@angular/forms";
import {ActivatedRoute, Router, RouterLink} from "@angular/router";
import {BehaviorSubject, catchError, combineLatest, debounceTime, distinctUntilChanged, EMPTY, map, of, Subject, switchMap, tap} from "rxjs";
import {
  DashboardContentLayoutComponent
} from "@modules/dashboard/layouts/dashboard-content-layout/dashboard-content-layout.component";
import {Button} from "primeng/button";
import {TranslatePipe, TranslateService} from "@ngx-translate/core";
import {MenuItem, PrimeTemplate} from "primeng/api";
import {TableLazyLoadEvent, TableModule} from "primeng/table";
import {InputTextModule} from "primeng/inputtext";
import {Skeleton} from "primeng/skeleton";
import {Tooltip} from "primeng/tooltip";
import {ModelsAsset, ModelsTransactionStats, TransactionsService} from "@core/api";
import {NotificationService} from "@shared/services/notification.service";
import {ConfirmService} from "@shared/services/confirm.service";
import {TransactionStore} from "@modules/dashboard/transactions/stores/transaction.service";
import {
  AccountWithImage,
  BrokerImageService,
  BrokerWithImage,
  TransactionPageWithImage,
  TransactionWithImage
} from "@shared/services/broker-image.service";
import {handleErrors} from "@shared/utils/errors";
import {UtcDatePipe} from "@shared/pipes/utc-date.pipe";
import {DecimalAmountPipe} from "@shared/pipes/decimal-amount.pipe";
import {MoneyPipe} from "@shared/pipes/money.pipe";
import {DISPLAY_SIGNIFICANT_DIGITS} from "@shared/utils/decimal";
import {transactionTypeLabel, transactionTypeSeverity} from "@shared/utils/transaction-types";
import {EntityAvatarComponent} from "@shared/components/entity-avatar/entity-avatar.component";
import {RowMenuComponent} from "@shared/components/row-menu/row-menu.component";
import {
  activeFilterCount,
  clearedFilters,
  defaultFilters,
  FilterChip,
  filterChips,
  filtersToQuery,
  filtersToQueryParams,
  PAGE_SIZES,
  queryParamsToFilters,
  removeChip,
  sameFilters,
  sortToTableSort,
  tableSortToSort,
  TransactionFilters, savePageSize} from "@modules/dashboard/transactions/utils/transaction-filters";
import {TransactionFilterDrawerComponent} from "../../components/filter-drawer/filter-drawer.component";
import {TransactionExportDialogComponent} from "../../components/export-dialog/export-dialog.component";

import {AssetNamePipe} from "@shared/pipes/asset-name.pipe";
import {TransactionTypeComponent} from "@shared/components/transaction-type/transaction-type.component";
/** Icons of the transaction sources. */
export const SOURCE_ICONS: Record<string, string> = {manual: 'pi-pencil', csv: 'pi-file', api: 'pi-sync'};

const SCROLL_KEY = 'transactions.listScroll';

@Component({
  selector: 'app-transactions-list',
  imports: [TransactionTypeComponent, AssetNamePipe, 
    DashboardContentLayoutComponent,
    TranslatePipe,
    PrimeTemplate,
    TableModule,
    Button,
    InputTextModule,
    FormsModule,
    RouterLink,
    Skeleton,
    UtcDatePipe,
    DecimalAmountPipe,
    MoneyPipe,
    Tooltip,
    EntityAvatarComponent,
    RowMenuComponent,
    TransactionFilterDrawerComponent,
    TransactionExportDialogComponent,
  ],
  templateUrl: './list.component.html',
  styleUrl: './list.component.scss'
})
export class ListComponent implements OnInit {

  protected readonly displayDigits = DISPLAY_SIGNIFICANT_DIGITS;
  protected readonly pageSizes = PAGE_SIZES;
  protected readonly transactionTypeLabel = transactionTypeLabel;
  protected readonly transactionTypeSeverity = transactionTypeSeverity;
  protected readonly sourceIcons = SOURCE_ICONS;

  loading = false;
  transactions: TransactionWithImage[] = [];
  totalRecords = 0;
  accounts: AccountWithImage[] = [];
  brokers: BrokerWithImage[] = [];
  /** Assets seen in the drawer / the rows, for the chips labels. */
  knownAssets = new Map<string, ModelsAsset>();
  stats: ModelsTransactionStats | undefined;

  filtersVisible = false;
  exportVisible = false;

  // Current state (mirrors the URL query params)
  filters: TransactionFilters = defaultFilters();
  chips: FilterChip[] = [];

  searchText = '';
  private readonly search$ = new Subject<string>();
  private readonly refresh$ = new BehaviorSubject<void>(undefined);
  private readonly menus = new Map<string, MenuItem[]>();

  constructor(
    private notificationService: NotificationService,
    private brokerImageService: BrokerImageService,
    private transactionsService: TransactionsService,
    private transactionStore: TransactionStore,
    private confirmService: ConfirmService,
    private router: Router,
    private route: ActivatedRoute,
    private destroyRef: DestroyRef,
    private translateService: TranslateService,
  ) { }

  ngOnInit(): void {
    this.loadReferences();

    // Debounced search
    this.search$.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(search => this.applyFilters({search: search.trim() || undefined}));

    // The URL query params are the source of truth: each change reloads the page of transactions
    combineLatest([this.route.queryParams, this.refresh$]).pipe(
      map(([params]) => params),
      tap(params => {
        const previous = this.filters;
        this.filters = queryParamsToFilters(params);
        this.chips = filterChips(this.filters);
        this.searchText = this.filters.search ?? '';
        this.loading = true;
        if (!this.stats || statsKey(previous) !== statsKey(this.filters)) {
          this.loadStats();
        }
      }),
      switchMap(() => this.brokerImageService.cacheImagesAndGetTransactionsWithImages(filtersToQuery(this.filters)).pipe(
        catchError((error) => {
          handleErrors(error, this.notificationService);
          this.loading = false;
          return EMPTY;
        })
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((page: TransactionPageWithImage) => {
      this.transactions = page.items;
      this.totalRecords = page.total;
      this.menus.clear();
      page.items.forEach(t => t.asset?.id && this.knownAssets.set(t.asset.id, t.asset));
      this.loading = false;
      this.restoreScroll();
    });
  }

  // References (filter options, archived accounts included to filter on their transactions)

  loadReferences() {
    this.brokerImageService.getAccountsWithImages(true).subscribe({
      next: accounts => {
        this.accounts = accounts;
        const brokers = new Map<string, BrokerWithImage>();
        accounts.forEach(a => a.broker?.id && brokers.set(a.broker.id, a.broker));
        this.brokers = [...brokers.values()].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''));
      },
      error: (error: Error) => handleErrors(error, this.notificationService),
    });
  }

  /** Summary strip: the stats endpoint supports the accounts, brokers and period filters. */
  private loadStats() {
    const q = filtersToQuery(this.filters, false);
    this.transactionsService.getTransactionStats(q.brokerId, q.accountId, undefined, q.from, q.to)
      .pipe(catchError(() => of(undefined)))
      .subscribe(stats => this.stats = stats);
  }

  // Filters

  /** Applies a filters change: back to the first page and updates the URL. */
  applyFilters(changes: Partial<TransactionFilters>, resetPage = true) {
    const next: TransactionFilters = {...this.filters, ...changes};
    if (resetPage) {
      next.page = 1;
    }
    this.navigate(next);
  }

  navigate(filters: TransactionFilters) {
    if (sameFilters(filters, this.filters)) {
      return;
    }
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: filtersToQueryParams(filters),
      replaceUrl: true,
    });
  }

  onSearchInput(value: string) {
    this.search$.next(value);
  }

  onDrawerChange(filters: TransactionFilters) {
    this.navigate(filters);
  }

  onAssetsLoaded(assets: ModelsAsset[]) {
    assets.forEach(a => a.id && this.knownAssets.set(a.id, a));
  }

  get knownAssetList(): ModelsAsset[] {
    return [...this.knownAssets.values()];
  }

  removeChip(chip: FilterChip) {
    this.navigate(removeChip(this.filters, chip));
  }

  clearFilters() {
    this.navigate(clearedFilters(this.filters));
  }

  get filterCount(): number {
    return activeFilterCount(this.filters);
  }

  /** Label of a chip (translation key or plain text) and its params. */
  /** Active filters grouped by filter, for the export dialog (the period excluded: the dialog has its own fields). */
  exportFilterGroups(): {title: string; values: string[]}[] {
    const titles: Partial<Record<FilterChip['key'], string>> = {
      accountIds: 'accounts', brokerIds: 'brokers', assetIds: 'assets', types: 'types', sources: 'sources', currencies: 'currencies',
      minAmount: 'amount', minQuantity: 'quantity', syncRunId: 'sync-run', importId: 'import', search: 'search',
    };
    const groups = new Map<string, string[]>();
    for (const chip of this.chips) {
      const title = titles[chip.key];
      if (title) {
        const values = groups.get(title) ?? [];
        // the sync run and import chips are only their title
        if (chip.value !== undefined || title === 'amount' || title === 'quantity' || title === 'search') {
          values.push(this.chipLabel(chip));
        }
        groups.set(title, values);
      }
    }
    return [...groups].map(([title, values]) => ({title: 'transactions.filters.' + title, values}));
  }

  chipLabel(chip: FilterChip): string {
    const t = (key: string, params?: object) => this.translateService.instant(key, params);
    switch (chip.key) {
      case 'accountIds':
        return this.accounts.find(a => a.id === chip.value)?.name ?? t('transactions.filters.account');
      case 'brokerIds':
        return this.brokers.find(b => b.id === chip.value)?.name ?? t('transactions.filters.broker');
      case 'assetIds':
        return this.knownAssets.get(chip.value ?? '')?.symbol ?? t('transactions.filters.asset');
      case 'types':
        return t(transactionTypeLabel(chip.value));
      case 'sources':
        return t(`transactions.sources.${chip.value}`);
      case 'currencies':
        return chip.value ?? '';
      case 'minAmount':
      case 'maxAmount':
        return t('transactions.filters.amount-chip', {min: this.filters.minAmount ?? '0', max: this.filters.maxAmount ?? '∞'});
      case 'minQuantity':
      case 'maxQuantity':
        return t('transactions.filters.quantity-chip', {min: this.filters.minQuantity ?? '0', max: this.filters.maxQuantity ?? '∞'});
      case 'from':
      case 'to':
        return `${this.filters.from ?? '…'} → ${this.filters.to ?? '…'}`;
      case 'syncRunId':
        return t('transactions.filters.sync-run');
      case 'importId':
        return t('transactions.filters.import');
      case 'search':
        return `“${this.filters.search}”`;
    }
  }

  chipIcon(chip: FilterChip): string {
    switch (chip.key) {
      case 'accountIds': return 'pi-wallet';
      case 'brokerIds': return 'pi-building';
      case 'assetIds': return 'pi-chart-line';
      case 'types': return 'pi-tag';
      case 'sources': return 'pi-inbox';
      case 'currencies': return 'pi-money-bill';
      case 'from': case 'to': return 'pi-calendar';
      case 'syncRunId': return 'pi-sync';
      case 'importId': return 'pi-upload';
      case 'search': return 'pi-search';
      default: return 'pi-filter';
    }
  }

  // Table

  get first(): number {
    return (this.filters.page - 1) * this.filters.pageSize;
  }

  get tableSort() {
    return sortToTableSort(this.filters.sort);
  }

  onLazyLoad(event: TableLazyLoadEvent) {
    const pageSize = event.rows ?? this.filters.pageSize;
    const page = Math.floor((event.first ?? 0) / pageSize) + 1;
    const field = Array.isArray(event.sortField) ? event.sortField[0] : event.sortField;
    const sort = tableSortToSort(field, event.sortOrder);
    const changes = {page, pageSize, sort};
    // Changing the page size or the sort goes back to the first page
    const resetPage = pageSize !== this.filters.pageSize || sort !== this.filters.sort;
    if (pageSize !== this.filters.pageSize) {
      savePageSize(pageSize);
    }
    this.applyFilters(changes, resetPage);
  }

  /** "HH:mm" of a transaction date, '' when no time was given (midnight). */
  protected readonly timeOf = utcIsoToTime;

  /** Scroll position saved when a transaction is opened, restored when coming back to the same list. */
  private saveScroll() {
    sessionStorage.setItem(SCROLL_KEY, JSON.stringify({url: this.router.url, y: window.scrollY}));
  }

  private restoreScroll() {
    const saved = sessionStorage.getItem(SCROLL_KEY);
    if (!saved) {
      return;
    }
    sessionStorage.removeItem(SCROLL_KEY);
    const {url, y} = JSON.parse(saved) as {url: string; y: number};
    if (url === this.router.url && y > 0) {
      // after the rows are rendered
      setTimeout(() => window.scrollTo({top: y}));
    }
  }

  /** Opens a transaction; Ctrl / Cmd / Shift + click or a middle click opens it in a new tab. */
  open(transaction: TransactionWithImage, event?: Event) {
    const mouse = event instanceof MouseEvent ? event : undefined;
    if (mouse && (mouse.ctrlKey || mouse.metaKey || mouse.shiftKey || mouse.button === 1)) {
      mouse.preventDefault();
      const url = this.router.serializeUrl(this.router.createUrlTree(['/dashboard/transactions', transaction.id]));
      window.open(url, '_blank', 'noopener');
      return;
    }
    if (mouse && mouse.button !== 0) {
      return;
    }
    event?.preventDefault();
    this.transactionStore.transaction = transaction;
    this.saveScroll();
    this.router.navigate(['/dashboard/transactions', transaction.id]);
  }

  /** Overflow menu of a row (cached per row so the menu keeps its identity). */
  rowMenu(transaction: TransactionWithImage): MenuItem[] {
    const id = transaction.id ?? '';
    let items = this.menus.get(id);
    if (!items) {
      const t = (key: string) => this.translateService.instant(key);
      items = [
        {label: t('actions.view'), icon: 'pi pi-eye', command: () => this.open(transaction)},
        {label: t('actions.edit'), icon: 'pi pi-pencil', command: () => {
          this.transactionStore.transaction = transaction;
          this.router.navigate(['/dashboard/transactions', id, 'update']);
        }},
        {label: t('transactions.actions.filter-asset'), icon: 'pi pi-filter', visible: !!transaction.asset_id,
          command: () => this.applyFilters({assetIds: [transaction.asset_id!]})},
        {separator: true},
        {label: t('actions.delete'), icon: 'pi pi-trash', styleClass: 'text-red-500', command: () => this.delete(transaction)},
      ];
      this.menus.set(id, items);
    }
    return items;
  }

  delete(transaction: TransactionWithImage) {
    this.confirmService.showDeleteConfirmation({
      accept: () => this.transactionsService.deleteTransaction(transaction.id!).subscribe({
        next: () => {
          this.notificationService.showToastSuccess('transactions.messages.delete-success');
          this.stats = undefined;
          this.refresh$.next();
        },
        error: (error) => handleErrors(error, this.notificationService),
      }),
    });
  }
}

/** The stats only depend on these filters. */
function statsKey(f: TransactionFilters): string {
  return JSON.stringify([f.accountIds, f.brokerIds, f.from, f.to]);
}
