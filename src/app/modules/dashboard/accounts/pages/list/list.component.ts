import {Component, OnDestroy, OnInit} from '@angular/core';
import {FormsModule} from "@angular/forms";
import {RouterLink} from "@angular/router";
import {TranslatePipe, TranslateService} from "@ngx-translate/core";
import {finalize, Subscription, switchMap, timer} from "rxjs";
import {Button} from "primeng/button";
import {TableModule} from "primeng/table";
import {Tag} from "primeng/tag";
import {Skeleton} from "primeng/skeleton";
import {ToggleSwitch} from "primeng/toggleswitch";
import {Tooltip} from "primeng/tooltip";
import {AccountsService} from "@core/api";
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

/** Error code of a DELETE on an account that still has transactions. */
export const ACCOUNT_NOT_EMPTY = 'account-not-empty';
/** Polling interval of a running sync. */
export const SYNC_POLL_INTERVAL_MS = 3000;

@Component({
  selector: 'app-accounts-list',
  imports: [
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
  ],
  templateUrl: './list.component.html',
})
export class ListComponent implements OnInit, OnDestroy {

  protected readonly accountTypeLabel = accountTypeLabel;
  protected readonly syncErrorKey = syncErrorKey;
  protected readonly syncStatusSeverity = syncStatusSeverity;

  loading = true;
  accounts: AccountWithImage[] = [];
  groups: AccountGroup[] = [];
  brokers: BrokerWithImage[] = [];
  showArchived = false;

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
  ) {}

  ngOnInit(): void {
    this.loadAccounts();
    this.loadBrokers();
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
