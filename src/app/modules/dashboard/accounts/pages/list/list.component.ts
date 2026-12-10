import {Component, OnDestroy, OnInit} from '@angular/core';
import {FormsModule} from "@angular/forms";
import {Router, RouterLink} from "@angular/router";
import {TranslatePipe, TranslateService} from "@ngx-translate/core";
import {finalize, Subscription, switchMap, timer} from "rxjs";
import {Button} from "primeng/button";
import {TableModule} from "primeng/table";
import {Tag} from "primeng/tag";
import {Skeleton} from "primeng/skeleton";
import {ToggleSwitch} from "primeng/toggleswitch";
import {Tooltip} from "primeng/tooltip";
import {AccountsService, ModelsPortfolioSummary, PortfolioService} from "@core/api";
import {MenuItem} from "primeng/api";
import {InputText} from "primeng/inputtext";
import {EntityAvatarComponent} from "@shared/components/entity-avatar/entity-avatar.component";
import {RowMenuComponent} from "@shared/components/row-menu/row-menu.component";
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
import {ConfirmService} from "@shared/services/confirm.service";
import {handleErrors, ResponseError} from "@shared/utils/errors";
import {
  AccountSyncDialogComponent
} from "@modules/dashboard/accounts/components/account-sync-dialog/account-sync-dialog.component";
import {ModelsAccount, SyncService} from "@core/api";
import {syncErrorKey, syncStatusSeverity} from "../../sync.utils";
import {UtcDatePipe} from "@shared/pipes/utc-date.pipe";
import {AccountGroup, accountTypeLabel, groupAccountsByBroker} from "@shared/utils/accounts";

import {AllocationDonutComponent} from "@modules/dashboard/pages/overview/allocation-donut.component";
import {Allocation, allocationFrom, allocationTotal} from "@modules/dashboard/pages/overview/chart-utils";
/** Error code of a DELETE on an account that still has transactions. */
export const ACCOUNT_NOT_EMPTY = 'account-not-empty';
/** Grouping key of an account (its broker). */
const brokerKey = (a: AccountWithImage) => a.broker?.id ?? '';
/** Polling interval of a running sync. */
export const SYNC_POLL_INTERVAL_MS = 3000;

/** localStorage key of the collapsed brokers of the accounts page. */
const COLLAPSED_KEY = 'accounts.collapsedBrokers';

@Component({
  selector: 'app-accounts-list',
  imports: [AllocationDonutComponent, 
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
    AccountSyncDialogComponent,
    UtcDatePipe,
    InputText,
    EntityAvatarComponent,
    RowMenuComponent,
    MoneyPipe,
    SyncStatusTagComponent,
  ],
  templateUrl: './list.component.html',
})
export class ListComponent implements OnInit, OnDestroy {

  protected readonly accountTypeLabel = accountTypeLabel;
  protected readonly syncErrorKey = syncErrorKey;
  protected readonly syncStatusSeverity = syncStatusSeverity;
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
  private menus = new Map<string, MenuItem[]>();

  dialogVisible = false;
  editedAccount: AccountWithImage | null = null;

  syncDialogVisible = false;
  syncAccount: AccountWithImage | null = null;
  /** Polling subscriptions of the accounts whose sync is running, by account id. */
  readonly syncPolls = new Map<string, Subscription>();

  constructor(
    private accountsService: AccountsService,
    private brokerImageService: BrokerImageService,
    private notificationService: NotificationService,
    private confirmService: ConfirmService,
    private syncService: SyncService,
    private translateService: TranslateService,
    private portfolioService?: PortfolioService,
    private router?: Router,
  ) {}

  ngOnInit(): void {
    this.loadAccounts();
    this.loadBrokers();
    this.loadSummaries();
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
      synced: items.filter(a => this.sync(a).sync_provider).length,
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

  /** Overflow menu of a row (cached so the popup keeps its model). */
  rowMenu(account: AccountWithImage): MenuItem[] {
    const key = `${account.id}:${account.archived}:${!!this.sync(account).sync_provider}`;
    let items = this.menus.get(key);
    if (!items) {
      const t = (k: string) => this.translateService.instant(k);
      items = [
        {label: t('actions.view'), icon: 'pi pi-eye', command: () => this.open(account)},
        {label: t('actions.edit'), icon: 'pi pi-pencil', command: () => this.openEdit(account)},
        {label: t('accounts.sync.settings'), icon: 'pi pi-cog', command: () => this.openSync(account)},
        {label: t('accounts.actions.import'), icon: 'pi pi-upload', command: () => this.router?.navigate(['/dashboard/imports/new'], {queryParams: {account_id: account.id}})},
        {label: t('accounts.actions.transactions'), icon: 'pi pi-list', command: () => this.router?.navigate(['/dashboard/transactions'], {queryParams: {account_id: account.id}})},
        {separator: true},
        {label: t(account.archived ? 'accounts.actions.unarchive' : 'accounts.actions.archive'), icon: account.archived ? 'pi pi-replay' : 'pi pi-inbox', command: () => this.toggleArchived(account)},
        {label: t('actions.delete'), icon: 'pi pi-trash', styleClass: 'text-red-500', command: (e) => this.onDelete(e.originalEvent as Event, account)},
      ];
      this.menus.set(key, items);
    }
    return items;
  }

  ngOnDestroy(): void {
    this.syncPolls.forEach(sub => sub.unsubscribe());
    this.syncPolls.clear();
  }

  loadAccounts() {
    this.loading = true;
    // Archived accounts are always loaded, then hidden client-side unless requested
    this.brokerImageService.getAccountsWithImages(true).pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: accounts => {
        this.accounts = accounts;
        this.menus.clear();
        this.regroup();
        // Resume the polling of syncs started elsewhere (scheduler, other tab)
        accounts.filter(a => this.isSyncActive(a)).forEach(a => this.pollSync(a));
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

  // Create / edit

  openCreate() {
    this.editedAccount = null;
    this.dialogVisible = true;
  }

  openEdit(account: AccountWithImage) {
    this.editedAccount = account;
    this.dialogVisible = true;
  }

  onSaved() {
    this.loadAccounts();
  }

  // Archive

  toggleArchived(account: AccountWithImage) {
    if (!account.id) {
      return;
    }
    const archived = !account.archived;
    this.accountsService.updateAccount(account.id, {
      name: account.name, type: account.type, currency: account.currency, external_ref: account.external_ref ?? '', archived,
    }).subscribe({
      next: () => {
        this.notificationService.showToastSuccess(
          archived ? 'accounts.messages.archive-success' : 'accounts.messages.unarchive-success', {name: account.name});
        this.loadAccounts();
      },
      error: (error: ResponseError) => handleErrors(error, this.notificationService),
    });
  }

  // Delete

  onDelete(event: Event, account: AccountWithImage) {
    this.confirmService.showDeleteConfirmation({
      event,
      message: 'accounts.messages.delete-confirmation',
      messageParams: {name: account.name},
      accept: () => this.deleteAccount(event, account),
    });
  }

  deleteAccount(event: Event, account: AccountWithImage, cascade = false) {
    if (!account.id) {
      return;
    }
    this.loading = true;
    this.accountsService.deleteAccount(account.id, cascade || undefined).pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: () => {
        this.notificationService.showToastSuccess('accounts.messages.delete-success', {name: account.name});
        this.loadAccounts();
      },
      error: (error: ResponseError) => {
        if (!cascade && error.status === 409 && (error.error?.message ?? ACCOUNT_NOT_EMPTY) === ACCOUNT_NOT_EMPTY) {
          this.confirmCascade(event, account);
          return;
        }
        handleErrors(error, this.notificationService);
      },
    });
  }

  /** The account still has transactions: explicit second confirmation before deleting them too. */
  confirmCascade(event: Event, account: AccountWithImage) {
    this.confirmService.showDeleteConfirmation({
      event,
      header: 'accounts.messages.cascade-header',
      message: 'accounts.messages.cascade-confirmation',
      messageParams: {name: account.name, count: account.transactions_count ?? '?'},
      acceptLabel: 'accounts.messages.cascade-button',
      accept: () => this.deleteAccount(event, account, true),
    });
  }

  // Sync

  sync(account: AccountWithImage): ModelsAccount {
    return account as ModelsAccount;
  }

  isSyncActive(account: AccountWithImage): boolean {
    const status = this.sync(account).last_sync_status;
    return status === 'running' || status === 'queued';
  }

  isSyncing(account: AccountWithImage): boolean {
    return !!account.id && this.syncPolls.has(account.id);
  }

  openSync(account: AccountWithImage) {
    this.syncAccount = account;
    this.syncDialogVisible = true;
  }

  /** From the sync dialog: the API keys are edited in the account dialog. */
  onEditCredentials() {
    if (this.syncAccount) {
      this.openEdit(this.syncAccount);
    }
  }

  runSync(account: AccountWithImage) {
    if (!account.id || this.isSyncing(account)) {
      return;
    }
    this.syncService.runAccountSync(account.id).subscribe({
      next: () => {
        this.notificationService.showToastSuccess('accounts.sync.messages.run-started', {name: account.name});
        this.pollSync(account);
      },
      error: (error: ResponseError) => {
        const code = error.error?.message;
        if (error.status === 409) {
          // Already running: just follow it
          this.pollSync(account);
          return;
        }
        handleErrors(error, this.notificationService,
          () => this.notificationService.showToastError(syncErrorKey(code)));
      },
    });
  }

  /** Polls the sync state until the run is over, then refreshes the account list. */
  pollSync(account: AccountWithImage) {
    const id = account.id;
    if (!id || this.syncPolls.has(id)) {
      return;
    }
    const sub = timer(SYNC_POLL_INTERVAL_MS, SYNC_POLL_INTERVAL_MS).pipe(
      switchMap(() => this.syncService.getAccountSync(id)),
    ).subscribe({
      next: settings => {
        if (settings.running) {
          return;
        }
        this.stopPolling(id);
        const run = settings.last_run;
        if (run?.status === 'error') {
          this.notificationService.showToastError('accounts.sync.messages.run-error',
            {name: account.name, error: this.translateError(run.error_code)});
        } else {
          this.notificationService.showToastSuccess('accounts.sync.messages.run-success',
            {name: account.name, imported: run?.imported ?? 0});
        }
        this.loadAccounts();
      },
      error: (error: ResponseError) => {
        this.stopPolling(id);
        handleErrors(error, this.notificationService);
      },
    });
    this.syncPolls.set(id, sub);
  }

  stopPolling(id: string) {
    this.syncPolls.get(id)?.unsubscribe();
    this.syncPolls.delete(id);
  }

  /** Toast params are not translated: translate the error code beforehand. */
  private translateError(code: string | null | undefined): string {
    return this.translateService.instant(syncErrorKey(code));
  }
}
