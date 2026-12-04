import {Component, OnInit} from '@angular/core';
import {FormsModule} from "@angular/forms";
import {RouterLink} from "@angular/router";
import {TranslatePipe} from "@ngx-translate/core";
import {finalize} from "rxjs";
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
import {AccountGroup, accountTypeLabel, groupAccountsByBroker} from "@shared/utils/accounts";

/** Error code of a DELETE on an account that still has transactions. */
export const ACCOUNT_NOT_EMPTY = 'account-not-empty';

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
  ],
  templateUrl: './list.component.html',
})
export class ListComponent implements OnInit {

  protected readonly accountTypeLabel = accountTypeLabel;

  loading = true;
  accounts: AccountWithImage[] = [];
  groups: AccountGroup[] = [];
  brokers: BrokerWithImage[] = [];
  showArchived = false;

  dialogVisible = false;
  editedAccount: AccountWithImage | null = null;

  constructor(
    private accountsService: AccountsService,
    private brokerImageService: BrokerImageService,
    private notificationService: NotificationService,
    private confirmService: ConfirmService,
  ) {}

  ngOnInit(): void {
    this.loadAccounts();
    this.loadBrokers();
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
      name: account.name, type: account.type, currency: account.currency, external_ref: account.external_ref ?? null, archived,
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
}
