import {Component, DestroyRef, Inject, OnInit} from '@angular/core';
import {takeUntilDestroyed} from "@angular/core/rxjs-interop";
import {DOCUMENT} from "@angular/common";
import {FormsModule} from "@angular/forms";
import {ActivatedRoute, Router, RouterLink} from "@angular/router";
import {HttpResponse} from "@angular/common/http";
import {Subject, debounceTime, distinctUntilChanged, finalize, switchMap, tap, catchError, EMPTY} from "rxjs";
import {
  DashboardContentLayoutComponent
} from "@modules/dashboard/layouts/dashboard-content-layout/dashboard-content-layout.component";
import {Button} from "primeng/button";
import {TranslatePipe, TranslateService} from "@ngx-translate/core";
import {PrimeTemplate} from "primeng/api";
import {TableLazyLoadEvent, TableModule} from "primeng/table";
import {Tag} from "primeng/tag";
import {InputTextModule} from "primeng/inputtext";
import {Select} from "primeng/select";
import {MultiSelect} from "primeng/multiselect";
import {DatePicker} from "primeng/datepicker";
import {Skeleton} from "primeng/skeleton";
import {Menu} from "primeng/menu";
import {MenuItem} from "primeng/api";
import {AssetsService, ModelsAsset, TransactionsService} from "@core/api";
import {NotificationService} from "@shared/services/notification.service";
import {TransactionStore} from "@modules/dashboard/transactions/stores/transaction.service";
import {
  BrokerImageService,
  BrokerWithImage,
  TransactionPageWithImage,
  TransactionWithImage
} from "@shared/services/broker-image.service";
import {handleErrors} from "@shared/utils/errors";
import {UtcDatePipe} from "@shared/pipes/utc-date.pipe";
import {DecimalAmountPipe} from "@shared/pipes/decimal-amount.pipe";
import {TRANSACTION_TYPES, transactionTypeLabel, transactionTypeSeverity} from "@shared/utils/transaction-types";
import {AssetSelectComponent} from "@shared/components/asset-select/asset-select.component";
import {ImportDialogComponent} from "@modules/dashboard/transactions/components/import-dialog/import-dialog.component";
import {fromIsoDay, toIsoDay} from "@shared/utils/date";
import {
  defaultFilters,
  filtersToQuery,
  filtersToQueryParams,
  PAGE_SIZES,
  queryParamsToFilters,
  sameFilters,
  sortToTableSort,
  tableSortToSort,
  TransactionFilters
} from "@modules/dashboard/transactions/utils/transaction-filters";

export type ExportFormat = 'csv' | 'xlsx';

export const EXPORT_MIME_TYPES = {
  csv: 'text/csv',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
} as const;

@Component({
    selector: 'app-transactions-list',
    imports: [
    DashboardContentLayoutComponent,
    TranslatePipe,
    PrimeTemplate,
    TableModule,
    Button,
    Tag,
    InputTextModule,
    FormsModule,
    Select,
    MultiSelect,
    DatePicker,
    Menu,
    RouterLink,
    Skeleton,
    UtcDatePipe,
    DecimalAmountPipe,
    AssetSelectComponent,
    ImportDialogComponent,
],
    templateUrl: './list.component.html',
    styleUrl: './list.component.scss'
})
export class ListComponent implements OnInit {

  protected readonly pageSizes = PAGE_SIZES;
  protected readonly transactionTypes = TRANSACTION_TYPES.map(type => ({value: type, label: transactionTypeLabel(type)}));
  protected readonly transactionTypeLabel = transactionTypeLabel;
  protected readonly transactionTypeSeverity = transactionTypeSeverity;

  loading = false;
  exporting = false;
  importVisible = false;
  transactions: TransactionWithImage[] = [];
  totalRecords = 0;
  selectedTransaction: TransactionWithImage | undefined;
  brokers: BrokerWithImage[] = [];

  // Current state (mirrors the URL query params)
  filters: TransactionFilters = defaultFilters();

  // Filter inputs
  selectedBroker: BrokerWithImage | null = null;
  selectedAsset: ModelsAsset | null = null;
  dateRange: Date[] | null = null;
  searchText = '';
  private readonly search$ = new Subject<string>();

  exportItems: MenuItem[] = [
    {label: 'CSV', icon: 'pi pi-file', command: () => this.export('csv')},
    {label: 'XLSX', icon: 'pi pi-file-excel', command: () => this.export('xlsx')},
  ];

  constructor(
    private notificationService: NotificationService,
    private brokerImageService: BrokerImageService,
    private transactionsService: TransactionsService,
    private assetService: AssetsService,
    private transactionStore: TransactionStore,
    private router: Router,
    private route: ActivatedRoute,
    private destroyRef: DestroyRef,
    @Inject(DOCUMENT) private document: Document,
    private translateService: TranslateService,
  ) { }

  ngOnInit(): void {
    this.loadBrokers();

    // Debounced search
    this.search$.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(search => this.applyFilters({search: search.trim() || undefined}));

    // The URL query params are the source of truth: each change reloads the page of transactions
    this.route.queryParams.pipe(
      tap(params => {
        this.filters = queryParamsToFilters(params);
        this.syncInputs();
        this.loading = true;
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
      this.loading = false;
    });
  }

  /** Refreshes the page after an import (new transactions and possibly new brokers). */
  onImported() {
    this.loadBrokers();
    this.loading = true;
    this.brokerImageService.cacheImagesAndGetTransactionsWithImages(filtersToQuery(this.filters)).pipe(
      finalize(() => this.loading = false),
    ).subscribe({
      next: (page: TransactionPageWithImage) => {
        this.transactions = page.items;
        this.totalRecords = page.total;
      },
      error: (error) => handleErrors(error, this.notificationService),
    });
  }

  // Brokers (filter options)

  loadBrokers() {
    this.brokerImageService.getUsersBrokersWithImages().subscribe({
      next: userBrokers => {
        this.brokers = userBrokers.map(userBroker => userBroker.broker);
        this.syncInputs();
      },
      error: (error: Error) => handleErrors(error, this.notificationService),
    });
  }

  // Filters

  /** Updates the filters inputs from the current state. */
  private syncInputs() {
    this.selectedBroker = this.brokers.find(broker => broker.id === this.filters.brokerId) ?? null;
    this.searchText = this.filters.search ?? '';
    const from = fromIsoDay(this.filters.from);
    const to = fromIsoDay(this.filters.to);
    this.dateRange = from ? (to ? [from, to] : [from]) : null;

    // Load the asset when only its id is known (e.g. page opened from a URL)
    if (!this.filters.assetId) {
      this.selectedAsset = null;
    } else if (this.selectedAsset?.id !== this.filters.assetId) {
      const assetId = this.filters.assetId;
      this.assetService.getAsset(assetId).subscribe({
        next: (asset: ModelsAsset) => {
          if (this.filters.assetId === assetId) {
            this.selectedAsset = asset;
          }
        },
        error: () => this.selectedAsset = null,
      });
    }
  }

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

  onBrokerChange(broker: BrokerWithImage | null) {
    this.applyFilters({brokerId: broker?.id});
  }

  onAssetChange(asset: ModelsAsset | null) {
    this.selectedAsset = asset;
    this.applyFilters({assetId: asset?.id});
  }

  onTypesChange(types: TransactionFilters['types']) {
    this.applyFilters({types: types ?? []});
  }

  onDateRangeChange(range: (Date | null)[] | null) {
    const from = range?.[0] ?? null;
    const to = range?.[1] ?? null;
    // Wait for the second date of the range before filtering
    if (from && !to) {
      return;
    }
    this.applyFilters({from: from ? toIsoDay(from) : undefined, to: to ? toIsoDay(to) : undefined});
  }

  clearFilters() {
    this.navigate({...defaultFilters(), pageSize: this.filters.pageSize});
  }

  hasFilters(): boolean {
    const f = this.filters;
    return !!(f.brokerId || f.assetId || f.types.length || f.from || f.to || f.search);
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
    this.applyFilters(changes, resetPage);
  }

  onRowSelect() {

    // Store transaction
    this.transactionStore.transaction = this.selectedTransaction;

    // Move to transaction page
    this.router.navigate(['/dashboard/transactions', this.selectedTransaction?.id]);
  }

  // Export

  export(format: ExportFormat) {
    const q = filtersToQuery(this.filters, false);
    this.exporting = true;
    this.transactionsService.exportTransactions(
      format, q.brokerId ? [q.brokerId] : undefined, q.assetId ? [q.assetId] : undefined, q.type, q.currency, q.from, q.to, q.search, this.translateService.getCurrentLang() ?? undefined, q.sort,
      'response', false, {httpHeaderAccept: EXPORT_MIME_TYPES[format]}
    ).pipe(finalize(() => {
      this.exporting = false;
    })).subscribe({
      next: (response: HttpResponse<Blob>) => {
        if (response.headers.get('X-Export-Truncated') === 'true') {
          this.notificationService.showToastWarn('transactions.export.truncated');
        }
        if (response.body) {
          this.downloadBlob(response.body, exportFilename(response.headers.get('Content-Disposition'), format));
        }
      },
      error: (error) => handleErrors(error, this.notificationService),
    });
  }

  private downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = filename;
    this.document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
}

/**
 * Filename of an export: from the Content-Disposition header when readable, else "transactions-YYYYMMDD.<format>".
 */
export function exportFilename(contentDisposition: string | null, format: ExportFormat, now = new Date()): string {
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(contentDisposition ?? '');
  if (match) {
    return decodeURIComponent(match[1]);
  }
  return `transactions-${toIsoDay(now).replace(/-/g, '')}.${format}`;
}
