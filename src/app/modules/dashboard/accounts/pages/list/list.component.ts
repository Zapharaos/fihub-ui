import {Component, OnInit} from '@angular/core';
import {FormsModule} from "@angular/forms";
import {ActivatedRoute, Router, RouterLink} from "@angular/router";
import {BANK_SETTINGS_ROUTE, bankErrorKey, bankStatusSeverity} from "@shared/utils/bank";
import {TranslatePipe, TranslateService} from "@ngx-translate/core";
import {finalize} from "rxjs";
import {Button} from "primeng/button";
import {TableModule} from "primeng/table";
import {Tag} from "primeng/tag";
import {Skeleton} from "primeng/skeleton";
import {ToggleSwitch} from "primeng/toggleswitch";
import {Tooltip} from "primeng/tooltip";
import {Menu} from "primeng/menu";
import {MenuItem} from "primeng/api";
import {ModelsPortfolioSummary, PortfolioService} from "@core/api";
import {InputText} from "primeng/inputtext";
import {EntityAvatarComponent} from "@shared/components/entity-avatar/entity-avatar.component";
import {MoneyPipe} from "@shared/pipes/money.pipe";
import {signClass} from "@shared/utils/portfolio";
import {SyncStatusTagComponent} from "@modules/dashboard/sync/components/sync-status-tag.component";
import {
  DashboardContentLayoutComponent
} from "@modules/dashboard/layouts/dashboard-content-layout/dashboard-content-layout.component";
import {
  AccountFormDialogComponent
} from "@modules/dashboard/accounts/components/account-form-dialog/account-form-dialog.component";
import {AccountWithImage, BrokerImageService, BrokerWithImage} from "@shared/services/broker-image.service";
import {NotificationService} from "@shared/services/notification.service";
import {handleErrors, ResponseError} from "@shared/utils/errors";
import {
  AccountActionsComponent,
  isBankLinked
} from "@modules/dashboard/accounts/components/account-actions/account-actions.component";
import {BankService, ModelsAccount, ModelsBankConnection} from "@core/api";
import {syncErrorKey, syncStatusSeverity} from "../../sync.utils";
import {UtcDatePipe} from "@shared/pipes/utc-date.pipe";
import {TransactionExportDialogComponent} from "@modules/dashboard/transactions/components/export-dialog/export-dialog.component";
import {AccountGroup, accountTypeLabel, groupAccountsByBroker} from "@shared/utils/accounts";

import {AllocationDonutComponent} from "@modules/dashboard/pages/overview/allocation-donut.component";
import {Allocation, allocationFrom, allocationTotal} from "@modules/dashboard/pages/overview/chart-utils";
/** Grouping key of an account (its broker). */
const brokerKey = (a: AccountWithImage) => a.broker?.id ?? '';

/** localStorage key of the collapsed brokers of the accounts page. */
const COLLAPSED_KEY = 'accounts.collapsedBrokers';

@Component({
  selector: 'app-accounts-list',
  imports: [Menu, AllocationDonutComponent, 
    DashboardContentLayoutComponent,
    TranslatePipe,
    FormsModule,
    RouterLink,
    Button,
    TableModule,
    Tag,
    Skeleton,
    ToggleSwitch,
    Tooltip,
    AccountFormDialogComponent,
    AccountActionsComponent,
    UtcDatePipe,
    InputText,
    EntityAvatarComponent,
    MoneyPipe,
    SyncStatusTagComponent,
    TransactionExportDialogComponent,
  ],
  templateUrl: './list.component.html',
})
export class ListComponent implements OnInit {

  protected readonly bankRoute = BANK_SETTINGS_ROUTE;

  /** Ways to add an account (manual, file import, bank connection); rebuilt only when the language changes (stable menu). */
  private addMenuCache: {lang?: string; items: MenuItem[]} = {items: []};

  protected addMenu(): MenuItem[] {
    const lang = this.translateService.getCurrentLang() ?? '';
    if (this.addMenuCache.lang !== lang) {
      this.addMenuCache = {lang, items: [
        {label: this.translateService.instant('accounts.add-manual'), icon: 'pi pi-plus', command: () => this.openCreate()},
        {label: this.translateService.instant('imports.new-button'), icon: 'pi pi-upload', routerLink: '/dashboard/imports/new'},
        {label: this.translateService.instant('bank.connect-button'), icon: 'pi pi-building-columns', routerLink: BANK_SETTINGS_ROUTE},
      ]};
    }
    return this.addMenuCache.items;
  }
  protected readonly accountTypeLabel = accountTypeLabel;
  protected readonly syncErrorKey = syncErrorKey;
  protected readonly syncStatusSeverity = syncStatusSeverity;
  protected readonly bankStatusSeverity = bankStatusSeverity;
  protected readonly signClass = signClass;

  loading = true;
  accounts: AccountWithImage[] = [];
  groups: AccountGroup[] = [];
  brokers: BrokerWithImage[] = [];
  showArchived = false;
  search = '';
  /** Portfolio summaries by account id (value, P&L, returns). */
  summaries = new Map<string, ModelsPortfolioSummary>();
  baseCurrency: string | undefined;
  summariesLoading = true;
  /** Bank connections by id (status of the bank-linked accounts). */
  connections = new Map<string, ModelsBankConnection>();
  /** Accounts whose sync is running. */
  readonly syncingIds = new Set<string>();

  dialogVisible = false;
  editedAccount: AccountWithImage | null = null;

  /** Export dialog: selected rows (or the row of the menu), none = all. */
  selected: AccountWithImage[] = [];
  exportVisible = false;
  exportIds: string[] = [];

  openExport(ids: string[]): void {
    this.exportIds = ids;
    this.exportVisible = true;
  }

  selectedIds(): string[] {
    return this.selected.map(a => a.id ?? '');
  }


  constructor(
    private brokerImageService: BrokerImageService,
    private notificationService: NotificationService,
    private translateService: TranslateService,
    private portfolioService?: PortfolioService,
    private router?: Router,
    private route?: ActivatedRoute,
    private bankService?: BankService,
  ) {}

  ngOnInit(): void {
    this.handleBankReturn();
    this.loadAccounts();
    this.loadBrokers();
    this.loadSummaries();
    this.loadConnections();
  }

  /** Toast for the return of the bank authorization (?bank=connected|error&reason=code), then cleans the URL. */
  handleBankReturn(): void {
    const params = this.route?.snapshot?.queryParamMap;
    const bank = params?.get('bank');
    if (!bank) {
      return;
    }
    if (bank === 'connected') {
      this.notificationService.showToastSuccess('bank.return.connected');
    } else {
      this.notificationService.showToastError(bankErrorKey(params?.get('reason') ?? ''), undefined, 'bank.return.error');
    }
    this.router?.navigate([], {relativeTo: this.route, queryParams: {bank: null, reason: null}, queryParamsHandling: 'merge', replaceUrl: true});
  }

  loadSummaries() {
    if (!this.portfolioService) {
      this.summariesLoading = false;
      return;
    }
    this.summariesLoading = true;
    this.portfolioService.getPortfolioAccountSummaries().pipe(finalize(() => this.summariesLoading = false)).subscribe({
      next: result => {
        this.baseCurrency = result.base_currency;
        this.summaries = new Map((result.items ?? []).map(i => [i.id ?? '', i]));
      },
      error: () => this.summaries = new Map(),
    });
  }

  /** Totals of the visible accounts for the summary strip. */
  get totals() {
    const items = this.groups.flatMap(g => g.items);
    const sum = (key: keyof ModelsPortfolioSummary) => items.reduce((acc, a) => acc + (parseFloat(this.summaries.get(a.id ?? '')?.[key] as string ?? '') || 0), 0);
    return {
      count: items.length,
      synced: items.filter(a => this.isSynced(a)).length,
      errors: items.filter(a => this.sync(a).last_sync_status === 'error').length,
      value: String(sum('market_value')),
      unrealized: String(sum('unrealized_pnl')),
      income: String(sum('income')),
      fees: String(sum('fees')),
    };
  }

  /** Rows of the table: the visible groups flattened (grouped by broker), filtered by the search. */
  get rows(): AccountWithImage[] {
    const q = this.search.trim().toLowerCase();
    const rows = this.groups.flatMap(g => g.items).filter(a => !q
      || (a.name ?? '').toLowerCase().includes(q)
      || (a.broker?.name ?? '').toLowerCase().includes(q)
      || (a.external_ref ?? '').toLowerCase().includes(q));
    const counts = new Map<string, number>();
    rows.forEach(a => counts.set(brokerKey(a), (counts.get(brokerKey(a)) ?? 0) + 1));
    this.groupedBrokers = new Set([...counts].filter(([, n]) => n > 1).map(([k]) => k));
    return rows;
  }

  /** Brokers with several visible accounts (they get a group header row). */
  private groupedBrokers = new Set<string>();

  /** True when the account belongs to a broker with several visible accounts. */
  isGrouped(account: AccountWithImage): boolean {
    return this.groupedBrokers.has(brokerKey(account));
  }

  protected readonly allocationTotal = allocationTotal;

  /** Market value by visible account (doughnut). */
  accountAllocation(): Allocation[] {
    return allocationFrom(this.groups.flatMap(g => g.items).map(a => ({
      id: a.id ?? '', label: a.broker?.name && a.broker.name !== a.name ? `${a.name} · ${a.broker.name}` : (a.name ?? ''),
      value: this.summaries.get(a.id ?? '')?.market_value,
    })));
  }

  /** Market value by account type (doughnut). */
  typeAllocation(): Allocation[] {
    const byType = new Map<string, number>();
    for (const a of this.groups.flatMap(g => g.items)) {
      const v = parseFloat(this.summaries.get(a.id ?? '')?.market_value ?? '') || 0;
      byType.set(a.type ?? '', (byType.get(a.type ?? '') ?? 0) + v);
    }
    return allocationFrom([...byType].map(([type, value]) => ({
      id: type, label: this.translateService.instant(accountTypeLabel(type)), value,
    })));
  }

  /** Brokers whose accounts are collapsed (kept between visits). */
  private collapsed = new Set<string>(JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? '[]') as string[]);

  isCollapsed(account: AccountWithImage): boolean {
    return this.collapsed.has(brokerKey(account));
  }

  toggleBroker(account: AccountWithImage): void {
    const key = brokerKey(account);
    if (!this.collapsed.delete(key)) {
      this.collapsed.add(key);
    }
    localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...this.collapsed]));
  }

  /** Totals of the visible accounts of the broker of an account (group header row). */
  brokerTotals(account: AccountWithImage) {
    const key = brokerKey(account);
    const items = this.groups.flatMap(g => g.items).filter(a => brokerKey(a) === key);
    const sum = (k: keyof ModelsPortfolioSummary) => items.reduce((acc, a) => acc + (parseFloat(this.summaries.get(a.id ?? '')?.[k] as string ?? '') || 0), 0);
    return {
      count: items.length,
      value: String(sum('market_value')),
      unrealized: String(sum('unrealized_pnl')),
      transactions: items.reduce((acc, a) => acc + (a.transactions_count ?? 0), 0),
    };
  }

  /**
   * Second line of the name cell: in a group, the reference or currency; alone, the broker name
   * (unless the account is already named after it).
   */
  secondaryText(account: AccountWithImage): string {
    const fallback = account.external_ref || account.currency || '';
    const broker = account.broker?.name?.trim() ?? '';
    // the broker is always shown in the group header row now
    if (this.isGrouped(account) || !broker || broker.toLowerCase() === (account.name ?? '').trim().toLowerCase() || fallback) {
      return fallback;
    }
    return broker;
  }

  summary(account: AccountWithImage): ModelsPortfolioSummary | undefined {
    return this.summaries.get(account.id ?? '');
  }

  open(account: AccountWithImage) {
    this.router?.navigate(['/dashboard/accounts', account.id]);
  }

  loadAccounts() {
    this.loading = true;
    // Archived accounts are always loaded, then hidden client-side unless requested
    this.brokerImageService.getAccountsWithImages(true).pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: accounts => {
        this.accounts = accounts;
        this.regroup();
      },
      error: (error: ResponseError) => handleErrors(error, this.notificationService),
    });
  }

  loadBrokers() {
    this.brokerImageService.getBrokersWithImages(true).subscribe({
      next: brokers => this.brokers = brokers,
      error: (error: ResponseError) => handleErrors(error, this.notificationService),
    });
  }

  regroup() {
    this.groups = groupAccountsByBroker(this.accounts, this.showArchived);
  }

  get archivedCount(): number {
    return this.accounts.filter(a => a.archived).length;
  }

  onShowArchivedChange(value: boolean) {
    this.showArchived = value;
    this.regroup();
  }

  // Create

  openCreate() {
    this.editedAccount = null;
    this.dialogVisible = true;
  }

  onSaved() {
    this.loadAccounts();
  }

  // Sync

  sync(account: AccountWithImage): ModelsAccount {
    return account as ModelsAccount;
  }

  /** Whether the account is synchronized (bank connection or sync provider). */
  isSynced(account: AccountWithImage): boolean {
    return isBankLinked(account) || !!this.sync(account).sync_provider;
  }

  /** Bank connection of a bank-linked account. */
  connection(account: AccountWithImage): ModelsBankConnection | undefined {
    return this.connections.get(account.bank_connection_id ?? '');
  }

  isSyncing(account: AccountWithImage): boolean {
    return !!account.id && this.syncingIds.has(account.id);
  }

  onSyncingChange(account: AccountWithImage, syncing: boolean) {
    if (!account.id) {
      return;
    }
    if (syncing) {
      this.syncingIds.add(account.id);
    } else {
      this.syncingIds.delete(account.id);
    }
  }

  loadConnections() {
    this.bankService?.listBankConnections().subscribe({
      next: list => this.connections = new Map((list ?? []).map(c => [c.id ?? '', c])),
      error: () => this.connections = new Map(),
    });
  }
}
