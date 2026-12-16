import {Component, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges} from '@angular/core';
import {Router} from '@angular/router';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {finalize, Subscription, switchMap, timer} from 'rxjs';
import {MenuItem} from 'primeng/api';
import {Button} from 'primeng/button';
import {Tooltip} from 'primeng/tooltip';
import {AccountsService, BankService, ModelsAccount, SyncService} from '@core/api';
import {RowMenuComponent} from '@shared/components/row-menu/row-menu.component';
import {AccountWithImage, BrokerImageService, BrokerWithImage} from '@shared/services/broker-image.service';
import {NotificationService} from '@shared/services/notification.service';
import {ConfirmService} from '@shared/services/confirm.service';
import {handleErrors, ResponseError} from '@shared/utils/errors';
import {bankErrorKey} from '@shared/utils/bank';
import {
  AccountFormDialogComponent
} from '@modules/dashboard/accounts/components/account-form-dialog/account-form-dialog.component';
import {
  AccountSyncDialogComponent
} from '@modules/dashboard/accounts/components/account-sync-dialog/account-sync-dialog.component';
import {
  AccountBankSyncDialogComponent
} from '@modules/dashboard/accounts/components/account-bank-sync-dialog/account-bank-sync-dialog.component';
import {syncErrorKey} from '@modules/dashboard/accounts/sync.utils';

/** Error code of a DELETE on an account that still has transactions. */
export const ACCOUNT_NOT_EMPTY = 'account-not-empty';
/** Polling interval of a running sync. */
export const SYNC_POLL_INTERVAL_MS = 3000;

/** Whether the account is synchronized through a bank connection (Enable Banking). */
export function isBankLinked(account: ModelsAccount | null | undefined): boolean {
  return !!account?.bank_connection_id;
}

/**
 * Actions of an account (sync now + overflow menu: view, edit, sync settings, import, transactions, archive, delete)
 * with their dialogs. Shared by the accounts table rows (`mode="row"`) and the account detail header (`mode="header"`).
 * Bank-linked accounts are synchronized through their bank connection instead of the API-key sync settings.
 */
@Component({
  selector: 'app-account-actions',
  imports: [TranslatePipe, Button, Tooltip, RowMenuComponent, AccountFormDialogComponent, AccountSyncDialogComponent,
    AccountBankSyncDialogComponent],
  template: `
    <div class="flex items-center justify-end gap-1" [class.gap-2]="mode === 'header'">
      @if (canSync) {
        @if (mode === 'header') {
          <p-button size="small" severity="secondary" [outlined]="true" icon="pi pi-refresh" [label]="'accounts.sync.run' | translate"
                    (click)="runSync()" [disabled]="syncing || !!account?.archived" [loading]="syncing" />
        } @else {
          <p-button icon="pi pi-refresh" severity="secondary" [text]="true" [rounded]="true" size="small"
                    (click)="runSync()" [disabled]="syncing || !!account?.archived" [loading]="syncing"
                    [ariaLabel]="'accounts.sync.run' | translate" [pTooltip]="'accounts.sync.run' | translate" tooltipPosition="top" />
        }
      }
      <app-row-menu [items]="menu" />
    </div>

    @if (formOpened) {
      <app-account-form-dialog [(visible)]="dialogVisible" [account]="account" [brokers]="brokerList" (saved)="changed.emit()" />
    }
    @if (syncOpened) {
      <app-account-sync-dialog [(visible)]="syncDialogVisible" [account]="account" (saved)="changed.emit()"
                               (editCredentials)="openEdit()" />
    }
    @if (bankOpened) {
      <app-account-bank-sync-dialog [(visible)]="bankDialogVisible" [account]="account" (synced)="changed.emit()" />
    }
  `,
})
export class AccountActionsComponent implements OnChanges, OnDestroy {

  @Input() account: AccountWithImage | null = null;
  /** Brokers of the edit dialog (loaded on demand when not given). */
  @Input() brokers: BrokerWithImage[] | null = null;
  /** row: icon buttons of a table row (with "view"); header: detail page header (import / transactions are buttons there). */
  @Input() mode: 'row' | 'header' = 'row';
  /** The account changed (edit, archive, sync settings, sync run over): reload it. */
  @Output() changed = new EventEmitter<void>();
  /** The account was deleted. */
  @Output() deleted = new EventEmitter<void>();
  /** A sync of the account is running (true) or over (false). */
  @Output() syncingChange = new EventEmitter<boolean>();
  /** Export of the account asked (row menu): the list opens its export dialog. */
  @Output() exportRequested = new EventEmitter<void>();

  menu: MenuItem[] = [];
  dialogVisible = false;
  syncDialogVisible = false;
  bankDialogVisible = false;
  /** Dialogs are only created once opened (one instance per table row). */
  formOpened = false;
  syncOpened = false;
  bankOpened = false;
  loadedBrokers: BrokerWithImage[] = [];
  private poll?: Subscription;
  private bankSyncing = false;

  constructor(
    private accountsService: AccountsService,
    private syncService: SyncService,
    private bankService: BankService,
    private brokerImageService: BrokerImageService,
    private notificationService: NotificationService,
    private confirmService: ConfirmService,
    private translateService: TranslateService,
    private router: Router,
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['account'] || changes['mode']) {
      this.menu = this.buildMenu();
      // Resume the polling of a sync started elsewhere (scheduler, other tab)
      if (this.account && !isBankLinked(this.account) && this.isSyncActive()) {
        this.pollSync();
      }
    }
  }

  ngOnDestroy(): void {
    this.poll?.unsubscribe();
  }

  get brokerList(): BrokerWithImage[] {
    return this.brokers ?? this.loadedBrokers;
  }

  get bankLinked(): boolean {
    return isBankLinked(this.account);
  }

  /** A "sync now" applies: bank connection or configured sync provider. */
  get canSync(): boolean {
    return this.bankLinked || !!this.account?.sync_provider;
  }

  get syncing(): boolean {
    return !!this.poll || this.bankSyncing;
  }

  isSyncActive(): boolean {
    const status = this.account?.last_sync_status;
    return status === 'running' || status === 'queued';
  }

  buildMenu(): MenuItem[] {
    const account = this.account;
    if (!account) {
      return [];
    }
    const t = (k: string) => this.translateService.instant(k);
    const items: MenuItem[] = [];
    if (this.mode === 'row') {
      items.push({label: t('actions.view'), icon: 'pi pi-eye', command: () => this.router.navigate(['/dashboard/accounts', account.id])});
    }
    items.push({label: t('actions.edit'), icon: 'pi pi-pencil', command: () => this.openEdit()});
    items.push(this.bankLinked
      ? {label: t('accounts.bank-sync.menu'), icon: 'pi pi-building-columns', command: () => this.openSync()}
      : {label: t('accounts.sync.settings'), icon: 'pi pi-cog', command: () => this.openSync()});
    if (this.mode === 'row') {
      items.push(
        {label: t('accounts.actions.import'), icon: 'pi pi-upload', command: () => this.router.navigate(['/dashboard/imports/new'], {queryParams: {account_id: account.id}})},
        {label: t('accounts.actions.transactions'), icon: 'pi pi-list', command: () => this.router.navigate(['/dashboard/transactions'], {queryParams: {account_id: account.id}})},
        {label: t('transactions.export.button'), icon: 'pi pi-download', command: () => this.exportRequested.emit()},
      );
    }
    items.push(
      {separator: true},
      {label: t(account.archived ? 'accounts.actions.unarchive' : 'accounts.actions.archive'), icon: account.archived ? 'pi pi-replay' : 'pi pi-inbox', command: () => this.toggleArchived()},
      {label: t('actions.delete'), icon: 'pi pi-trash', styleClass: 'text-red-500', command: (e) => this.onDelete(e.originalEvent as Event)},
    );
    return items;
  }

  // Edit

  openEdit(): void {
    if (!this.brokers && !this.loadedBrokers.length) {
      this.brokerImageService.getBrokersWithImages(true).subscribe({
        next: brokers => this.loadedBrokers = brokers,
        error: (error: ResponseError) => handleErrors(error, this.notificationService),
      });
    }
    this.formOpened = true;
    this.dialogVisible = true;
  }

  // Sync settings: bank connection or API-key / address settings

  openSync(): void {
    if (this.bankLinked) {
      this.bankOpened = true;
      this.bankDialogVisible = true;
    } else {
      this.syncOpened = true;
      this.syncDialogVisible = true;
    }
  }

  // Archive

  toggleArchived(): void {
    const account = this.account;
    if (!account?.id) {
      return;
    }
    const archived = !account.archived;
    this.accountsService.updateAccount(account.id, {
      name: account.name, type: account.type, currency: account.currency, external_ref: account.external_ref ?? '', archived,
    }).subscribe({
      next: () => {
        this.notificationService.showToastSuccess(
          archived ? 'accounts.messages.archive-success' : 'accounts.messages.unarchive-success', {name: account.name});
        this.changed.emit();
      },
      error: (error: ResponseError) => handleErrors(error, this.notificationService),
    });
  }

  // Delete

  onDelete(event: Event): void {
    this.confirmService.showDeleteConfirmation({
      event,
      message: 'accounts.messages.delete-confirmation',
      messageParams: {name: this.account?.name},
      accept: () => this.deleteAccount(event),
    });
  }

  deleteAccount(event: Event, cascade = false): void {
    const account = this.account;
    if (!account?.id) {
      return;
    }
    this.accountsService.deleteAccount(account.id, cascade || undefined).subscribe({
      next: () => {
        this.notificationService.showToastSuccess('accounts.messages.delete-success', {name: account.name});
        this.deleted.emit();
      },
      error: (error: ResponseError) => {
        if (!cascade && error.status === 409 && (error.error?.message ?? ACCOUNT_NOT_EMPTY) === ACCOUNT_NOT_EMPTY) {
          this.confirmCascade(event);
          return;
        }
        handleErrors(error, this.notificationService);
      },
    });
  }

  /** The account still has transactions: explicit second confirmation before deleting them too. */
  confirmCascade(event: Event): void {
    this.confirmService.showDeleteConfirmation({
      event,
      header: 'accounts.messages.cascade-header',
      message: 'accounts.messages.cascade-confirmation',
      messageParams: {name: this.account?.name, count: this.account?.transactions_count ?? '?'},
      acceptLabel: 'accounts.messages.cascade-button',
      accept: () => this.deleteAccount(event, true),
    });
  }

  // Sync now

  runSync(): void {
    if (this.bankLinked) {
      this.runBankSync();
      return;
    }
    const account = this.account;
    if (!account?.id || this.syncing) {
      return;
    }
    this.syncService.runAccountSync(account.id).subscribe({
      next: () => {
        this.notificationService.showToastSuccess('accounts.sync.messages.run-started', {name: account.name});
        this.pollSync();
      },
      error: (error: ResponseError) => {
        if (error.status === 409) {
          // Already running: just follow it
          this.pollSync();
          return;
        }
        handleErrors(error, this.notificationService,
          () => this.notificationService.showToastError(syncErrorKey(error.error?.message)));
      },
    });
  }

  /** Synchronizes the bank connection of the account (all its accounts), synchronously. */
  runBankSync(): void {
    const id = this.account?.bank_connection_id;
    if (!id || this.syncing) {
      return;
    }
    this.setBankSyncing(true);
    this.bankService.syncBankConnection(id).pipe(finalize(() => this.setBankSyncing(false))).subscribe({
      next: res => {
        this.notificationService.showToastSuccess('bank.connections.synced', {imported: res.imported ?? 0, duplicates: res.duplicates ?? 0});
        this.changed.emit();
      },
      error: err => this.notificationService.showToastError(bankErrorKey(err)),
    });
  }

  private setBankSyncing(value: boolean): void {
    this.bankSyncing = value;
    this.syncingChange.emit(value);
  }

  /** Polls the sync state until the run is over, then asks for a refresh. */
  pollSync(): void {
    const account = this.account;
    const id = account?.id;
    if (!id || this.poll) {
      return;
    }
    this.syncingChange.emit(true);
    this.poll = timer(SYNC_POLL_INTERVAL_MS, SYNC_POLL_INTERVAL_MS).pipe(
      switchMap(() => this.syncService.getAccountSync(id)),
    ).subscribe({
      next: settings => {
        if (settings.running) {
          return;
        }
        this.stopPolling();
        const run = settings.last_run;
        if (run?.status === 'error') {
          this.notificationService.showToastError('accounts.sync.messages.run-error',
            {name: account.name, error: this.translateService.instant(syncErrorKey(run.error_code))});
        } else {
          this.notificationService.showToastSuccess('accounts.sync.messages.run-success',
            {name: account.name, imported: run?.imported ?? 0});
        }
        this.changed.emit();
      },
      error: (error: ResponseError) => {
        this.stopPolling();
        handleErrors(error, this.notificationService);
      },
    });
  }

  stopPolling(): void {
    this.poll?.unsubscribe();
    this.poll = undefined;
    this.syncingChange.emit(false);
  }
}
