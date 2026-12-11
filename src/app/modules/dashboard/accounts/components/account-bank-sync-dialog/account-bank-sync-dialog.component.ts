import {Component, EventEmitter, Input, OnChanges, Output, SimpleChanges} from '@angular/core';
import {RouterLink} from '@angular/router';
import {TranslatePipe} from '@ngx-translate/core';
import {finalize} from 'rxjs';
import {Dialog} from 'primeng/dialog';
import {Button} from 'primeng/button';
import {Message} from 'primeng/message';
import {Skeleton} from 'primeng/skeleton';
import {Tag} from 'primeng/tag';
import {BankService, ModelsAccount, ModelsBankConnection} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {UtcDatePipe} from '@shared/pipes/utc-date.pipe';
import {BANK_SETTINGS_ROUTE, bankErrorKey, bankStatusSeverity, daysUntil} from '@shared/utils/bank';

/**
 * Synchronization of an account linked to a bank connection (Enable Banking): the connection status and
 * consent expiry, a "sync now" of the connection, and a link to the bank settings (renew, delete).
 * The API-key / address sync settings do not apply to these accounts.
 */
@Component({
  selector: 'app-account-bank-sync-dialog',
  imports: [TranslatePipe, RouterLink, Dialog, Button, Message, Skeleton, Tag, UtcDatePipe],
  template: `
    <p-dialog [visible]="visible" (visibleChange)="$event ? null : close()" [modal]="true" [draggable]="false"
              [style]="{width: '34rem'}" [breakpoints]="{'640px': '95vw'}"
              header="{{ 'accounts.sync.title' | translate: {name: account?.name ?? ''} }}">
      @if (loading) {
        <div class="flex flex-col gap-3"><p-skeleton height="2.5rem" /><p-skeleton height="2.5rem" /></div>
      } @else if (!connection) {
        <p-message severity="warn" [text]="'accounts.bank-sync.not-found' | translate" />
      } @else {
        <div class="flex flex-col gap-4">
          <p class="text-sm text-surface-500 m-0">{{ 'accounts.bank-sync.description' | translate }}</p>
          <dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm m-0">
            <dt class="text-surface-500">{{ 'accounts.bank-sync.bank' | translate }}</dt>
            <dd class="m-0 font-medium">{{ connection.aspsp_name }} <span class="text-surface-400">({{ connection.aspsp_country }})</span></dd>
            <dt class="text-surface-500">{{ 'accounts.bank-sync.status' | translate }}</dt>
            <dd class="m-0"><p-tag [severity]="severity(connection.status)" [value]="'bank.status.' + connection.status | translate" /></dd>
            <dt class="text-surface-500">{{ 'accounts.bank-sync.consent' | translate }}</dt>
            <dd class="m-0">
              @if (connection.valid_until) {
                {{ connection.valid_until | utcDate: {dateStyle: 'medium'} }}
                @let days = daysLeft(connection);
                @if (days !== null) {
                  <span class="text-surface-500">· {{ (days < 0 ? 'bank.connections.expired' : 'bank.connections.expires-in') | translate: {days: days} }}</span>
                }
              } @else { {{ 'bank.connections.no-expiry' | translate }} }
            </dd>
            <dt class="text-surface-500">{{ 'accounts.bank-sync.last-sync' | translate }}</dt>
            <dd class="m-0">@if (connection.last_synced_at) { {{ connection.last_synced_at | utcDate: {dateStyle: 'medium', timeStyle: 'short'} }} } @else { {{ 'accounts.sync.never' | translate }} }</dd>
          </dl>
          @if (connection.last_error) {
            <p-message severity="error" [text]="errorKey(connection.last_error) | translate" />
          }
          @if (needsRenewal) {
            <p-message severity="warn" [text]="'accounts.bank-sync.renew-hint' | translate" />
          }
          <a [routerLink]="historyRoute" [queryParams]="{account_id: account?.id}" (click)="close()"
             class="text-xs text-primary-600 dark:text-primary-400 hover:underline self-start">
            <i class="pi pi-history !text-xs mr-1"></i>{{ 'accounts.bank-sync.history' | translate }}
          </a>
        </div>
      }
      <ng-template #footer>
        <p-button [label]="'accounts.bank-sync.manage' | translate" icon="pi pi-building-columns" severity="secondary" [outlined]="true"
                  [routerLink]="bankRoute" (onClick)="close()" />
        <p-button [label]="'accounts.sync.run' | translate" icon="pi pi-refresh" [loading]="syncing"
                  [disabled]="!canSync" (onClick)="syncNow()" />
      </ng-template>
    </p-dialog>
  `,
})
export class AccountBankSyncDialogComponent implements OnChanges {
  protected readonly bankRoute = BANK_SETTINGS_ROUTE;
  /** Synchronization history (the bank synchronizations are recorded per account). */
  protected readonly historyRoute = '/dashboard/sync';
  protected readonly severity = bankStatusSeverity;

  @Input() visible = false;
  @Input() account: ModelsAccount | null = null;
  @Output() visibleChange = new EventEmitter<boolean>();
  /** A synchronization ran: the account data must be refreshed. */
  @Output() synced = new EventEmitter<void>();

  connection: ModelsBankConnection | null = null;
  loading = false;
  syncing = false;

  constructor(private bankService: BankService, private notificationService: NotificationService) {}

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['visible'] || changes['account']) && this.visible && this.account?.bank_connection_id) {
      this.load();
    }
  }

  load(): void {
    this.loading = true;
    this.bankService.listBankConnections().pipe(finalize(() => this.loading = false)).subscribe({
      next: list => this.connection = (list ?? []).find(c => c.id === this.account?.bank_connection_id) ?? null,
      error: err => {
        this.connection = null;
        this.notificationService.showToastError(bankErrorKey(err));
      },
    });
  }

  get needsRenewal(): boolean {
    const s = this.connection?.status;
    return s === 'expiring' || s === 'expired' || s === 'revoked';
  }

  get canSync(): boolean {
    const s = this.connection?.status;
    return !!this.connection && !this.syncing && s !== 'expired' && s !== 'revoked' && s !== 'pending';
  }

  daysLeft(c: ModelsBankConnection): number | null {
    return daysUntil(c.valid_until);
  }

  errorKey(code: string): string {
    return bankErrorKey(code);
  }

  syncNow(): void {
    const id = this.connection?.id;
    if (!id || this.syncing) {
      return;
    }
    this.syncing = true;
    this.bankService.syncBankConnection(id).pipe(finalize(() => this.syncing = false)).subscribe({
      next: res => {
        if (res.connection) {
          this.connection = res.connection;
        }
        this.notificationService.showToastSuccess('bank.connections.synced', {imported: res.imported ?? 0, duplicates: res.duplicates ?? 0});
        this.synced.emit();
      },
      error: err => {
        this.notificationService.showToastError(bankErrorKey(err));
        this.load();
      },
    });
  }

  close(): void {
    this.visible = false;
    this.visibleChange.emit(false);
  }
}
