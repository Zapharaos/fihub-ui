import {Component, inject, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {TranslatePipe} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {InputText} from 'primeng/inputtext';
import {SelectButton} from 'primeng/selectbutton';
import {Tag} from 'primeng/tag';
import {Message} from 'primeng/message';
import {Dialog} from 'primeng/dialog';
import {Checkbox} from 'primeng/checkbox';
import {Skeleton} from 'primeng/skeleton';
import {BankService, ModelsBankConnection, ModelsBankCredentialsStatus} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {UtcDatePipe} from '@shared/pipes/utc-date.pipe';
import {
  BANK_GUIDE_ROUTE, bankErrorKey, bankRedirectUrl, bankStatusSeverity, daysUntil, isPemPrivateKey, readFileAsText,
} from '@shared/utils/bank';
import {AddBankWizardComponent} from '@modules/profile/components/add-bank-wizard/add-bank-wizard.component';

type BankEnvironment = 'sandbox' | 'production';

/** Settings page "Bank connections": Enable Banking credentials (BYOK) and connected banks. */
@Component({
  selector: 'app-bank-settings',
  imports: [FormsModule, RouterLink, TranslatePipe, Button, InputText, SelectButton, Tag, Message, Dialog, Checkbox, Skeleton,
    UtcDatePipe, AddBankWizardComponent],
  template: `
    <div class="flex flex-col gap-6">
      <header class="flex flex-col gap-1">
        <h2 class="text-base font-semibold m-0">{{ 'bank.title' | translate }}</h2>
        <p class="text-sm text-surface-500 dark:text-surface-400 m-0">
          {{ 'bank.sub-title' | translate }}
          <a [routerLink]="guideRoute" class="text-primary-600 dark:text-primary-400">{{ 'bank.guide-link' | translate }}</a>
        </p>
      </header>

      <!-- Credentials (BYOK) -->
      <section class="flex flex-col gap-3">
        <div class="flex flex-col gap-0.5">
          <h2 class="text-base font-semibold m-0">{{ 'bank.credentials.title' | translate }}</h2>
          <p class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'bank.credentials.description' | translate }}</p>
        </div>
        <div class="rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900/40 p-5 sm:p-6 flex flex-col gap-5">
          <ol class="text-sm flex flex-col gap-2 m-0 ps-5 list-decimal">
            <li>{{ 'bank.steps.1' | translate }} <a href="https://enablebanking.com/cp/applications" target="_blank" rel="noopener noreferrer" class="text-primary-600 dark:text-primary-400">enablebanking.com</a></li>
            <li>{{ 'bank.steps.2' | translate }}</li>
            <li>{{ 'bank.steps.3' | translate }}
              <div class="flex items-center gap-2 mt-2">
                <code class="redirect-url text-xs px-2 py-1 rounded bg-surface-100 dark:bg-surface-800 break-all">{{ redirectUrl }}</code>
                <p-button icon="pi pi-copy" size="small" [text]="true" [ariaLabel]="'bank.copy' | translate" (onClick)="copyRedirectUrl()" />
              </div>
            </li>
            <li>{{ 'bank.steps.4' | translate }}</li>
          </ol>

          @if (credentials(); as c) {
            @if (c.has_credentials) {
              <p-message severity="success" size="small">
                {{ 'bank.credentials.configured' | translate: {application_id: c.application_id, environment: ('bank.environment.' + c.environment | translate), hint: c.hint ?? ''} }}
              </p-message>
            }
          }

          <form class="flex flex-col gap-4" (ngSubmit)="saveCredentials()">
            <div class="flex flex-col gap-1">
              <span class="text-sm font-medium">{{ 'bank.credentials.environment' | translate }}</span>
              <p-selectbutton name="environment" size="small" [options]="environments" optionLabel="label" optionValue="value" [allowEmpty]="false"
                              [(ngModel)]="environment">
                <ng-template #item let-item>{{ item.label | translate }}</ng-template>
              </p-selectbutton>
            </div>
            <div class="flex flex-col gap-1">
              <label for="bank-app-id" class="text-sm font-medium">{{ 'bank.credentials.application-id' | translate }}</label>
              <input pInputText id="bank-app-id" name="applicationId" pSize="small" autocomplete="off" [(ngModel)]="applicationId" />
            </div>
            <div class="flex flex-col gap-1">
              <span class="text-sm font-medium">{{ 'bank.credentials.private-key' | translate }}</span>
              <label class="flex items-center gap-3 p-4 border-2 border-dashed rounded-xl cursor-pointer transition-colors text-surface-600 dark:text-surface-300 hover:border-primary-400 hover:bg-primary-500/5 focus-within:border-primary-500"
                     [class]="keyInvalid() ? 'border-red-400' : dragOver ? 'border-primary-500 bg-primary-500/5' : 'border-surface-300 dark:border-surface-700'"
                     (dragover)="$event.preventDefault(); dragOver = true" (dragleave)="dragOver = false"
                     (drop)="$event.preventDefault(); dragOver = false; onKeyDrop($event)">
                <span class="flex items-center justify-center w-10 h-10 shrink-0 rounded-lg bg-primary-500/10 text-primary-500">
                  <i class="pi !text-lg" [class]="keyFileName() && !keyInvalid() ? 'pi-key' : 'pi-cloud-upload'"></i>
                </span>
                <span class="flex flex-col gap-0.5 min-w-0">
                  @if (keyFileName()) {
                    <span class="text-sm font-medium truncate">{{ keyFileName() }}</span>
                    <small class="text-surface-500">{{ 'profile.data.import.change' | translate }}</small>
                  } @else {
                    <span class="text-sm">{{ 'bank.credentials.key-dropzone' | translate }}</span>
                    <small class="text-surface-500">.pem</small>
                  }
                </span>
                <input id="bank-key" type="file" class="sr-only" accept=".pem,application/x-pem-file,text/plain" (change)="onKeyFile($event)"
                       [attr.aria-label]="'bank.credentials.private-key' | translate" />
              </label>
              @if (keyInvalid()) {
                <p-message severity="error" variant="simple" size="small">{{ 'bank.errors.bank-private-key-invalid' | translate }}</p-message>
              }
              <span class="text-xs text-surface-500 dark:text-surface-400">{{ 'bank.credentials.key-security' | translate }}</span>
            </div>
            <div class="flex flex-wrap gap-2">
              <p-button type="submit" size="small" [label]="'actions.save' | translate" [loading]="savingCredentials()"
                        [disabled]="!canSave()" />
              @if (credentials()?.has_credentials) {
                <p-button size="small" severity="danger" [outlined]="true" [label]="'bank.credentials.remove' | translate"
                          (onClick)="removeCredentials()" />
              }
            </div>
          </form>
        </div>
      </section>

      <!-- Connections -->
      <section class="flex flex-col gap-3">
        <div class="flex flex-row items-end justify-between gap-4">
          <div class="flex flex-col gap-0.5">
            <h2 class="text-base font-semibold m-0">{{ 'bank.connections.title' | translate }}</h2>
            <p class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'bank.connections.description' | translate }}</p>
          </div>
          <p-button size="small" icon="pi pi-plus" [label]="'bank.connections.add' | translate"
                    [disabled]="!credentials()?.has_credentials" (onClick)="wizardVisible.set(true)" />
        </div>
        <div class="rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900/40 divide-y divide-surface-200 dark:divide-surface-800">
          @if (loadingConnections()) {
            <div class="p-5"><p-skeleton height="2rem" /></div>
          } @else {
            @for (c of connections(); track c.id) {
              <div class="connection flex flex-col sm:flex-row sm:items-center gap-3 p-5">
                <div class="flex flex-col gap-1 flex-1 min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-sm font-medium">{{ c.aspsp_name }}</span>
                    <span class="text-xs text-surface-500">{{ c.aspsp_country }}</span>
                    <p-tag [severity]="severity(c.status)" [value]="'bank.status.' + c.status | translate" />
                  </div>
                  <span class="text-xs text-surface-500 dark:text-surface-400">
                    {{ expiryLabel(c) | translate: {days: daysLeft(c)} }}
                    · {{ 'bank.connections.accounts' | translate: {count: c.accounts_count ?? 0} }}
                    @if (c.last_synced_at) { · {{ 'bank.connections.last-sync' | translate }} {{ c.last_synced_at | utcDate }} }
                  </span>
                  @if (c.last_error) {
                    <span class="text-xs text-red-600 dark:text-red-400">{{ c.last_error }}</span>
                  }
                </div>
                <div class="flex gap-1 flex-wrap">
                  <p-button size="small" [outlined]="true" icon="pi pi-refresh" [label]="'bank.connections.renew' | translate"
                            [loading]="busy() === c.id + ':renew'" (onClick)="renew(c)" />
                  <p-button size="small" [outlined]="true" icon="pi pi-sync" [label]="'bank.connections.sync' | translate"
                            [disabled]="c.status !== 'active' && c.status !== 'expiring'"
                            [loading]="busy() === c.id + ':sync'" (onClick)="sync(c)" />
                  <p-button size="small" severity="danger" [text]="true" icon="pi pi-trash" [ariaLabel]="'actions.delete' | translate"
                            (onClick)="askDelete(c)" />
                </div>
              </div>
            } @empty {
              <div class="p-5 text-sm text-surface-500">{{ 'bank.connections.empty' | translate }}</div>
            }
          }
        </div>
      </section>
    </div>

    <app-add-bank-wizard [(visible)]="wizardVisible" />

    <p-dialog [header]="'bank.delete.title' | translate" [visible]="!!deleting()" (visibleChange)="!$event && deleting.set(null)"
              [modal]="true" [style]="{width: '28rem'}">
      <div class="flex flex-col gap-3 text-sm">
        <p class="m-0">{{ 'bank.delete.message' | translate: {name: deleting()?.aspsp_name} }}</p>
        <div class="flex items-center gap-2">
          <p-checkbox [binary]="true" [(ngModel)]="archiveAccounts" inputId="bank-delete-archive" />
          <label for="bank-delete-archive">{{ 'bank.delete.archive' | translate }}</label>
        </div>
      </div>
      <ng-template #footer>
        <p-button severity="secondary" [text]="true" [label]="'actions.cancel' | translate" (onClick)="deleting.set(null)" />
        <p-button severity="danger" [label]="'actions.delete' | translate" [loading]="busy() === 'delete'" (onClick)="confirmDelete()" />
      </ng-template>
    </p-dialog>
  `,
})
export class BankSettingsComponent implements OnInit {
  private readonly bankService = inject(BankService);
  private readonly notifications = inject(NotificationService);

  protected readonly guideRoute = BANK_GUIDE_ROUTE;
  readonly redirectUrl = bankRedirectUrl();
  readonly environments = [
    {value: 'sandbox', label: 'bank.environment.sandbox'},
    {value: 'production', label: 'bank.environment.production'},
  ];

  readonly credentials = signal<ModelsBankCredentialsStatus | null>(null);
  readonly connections = signal<ModelsBankConnection[]>([]);
  readonly loadingConnections = signal(true);
  readonly savingCredentials = signal(false);
  readonly keyFileName = signal('');
  readonly keyInvalid = signal(false);
  readonly busy = signal<string | null>(null);
  readonly wizardVisible = signal(false);
  readonly deleting = signal<ModelsBankConnection | null>(null);

  applicationId = '';
  environment: BankEnvironment = 'sandbox';
  privateKey = '';
  archiveAccounts = false;

  ngOnInit(): void {
    this.loadCredentials();
    this.loadConnections();
  }

  loadCredentials(): void {
    this.bankService.getBankCredentials().subscribe({
      next: c => {
        this.credentials.set(c);
        if (c.has_credentials) {
          this.applicationId = c.application_id ?? '';
          this.environment = c.environment ?? 'sandbox';
        }
      },
      error: err => this.notifications.showToastError(bankErrorKey(err)),
    });
  }

  loadConnections(): void {
    this.loadingConnections.set(true);
    this.bankService.listBankConnections().subscribe({
      next: list => {
        this.connections.set(list ?? []);
        this.loadingConnections.set(false);
      },
      error: err => {
        this.loadingConnections.set(false);
        this.notifications.showToastError(bankErrorKey(err));
      },
    });
  }

  dragOver = false;

  async onKeyDrop(event: DragEvent): Promise<void> {
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      await this.loadKey(file, file.name);
    }
  }

  async onKeyFile(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement | null)?.files?.[0];
    if (!file) {
      return;
    }
    await this.loadKey(file, file.name);
  }

  /** Reads the .pem client-side and keeps it in memory until saved. */
  async loadKey(file: Blob, name: string): Promise<void> {
    const text = await readFileAsText(file);
    this.keyFileName.set(name);
    this.keyInvalid.set(!isPemPrivateKey(text));
    this.privateKey = this.keyInvalid() ? '' : text.trim();
  }

  canSave(): boolean {
    return !!this.applicationId.trim() && !!this.privateKey && !this.savingCredentials();
  }

  saveCredentials(): void {
    if (!this.canSave()) {
      return;
    }
    this.savingCredentials.set(true);
    this.bankService.setBankCredentials({
      application_id: this.applicationId.trim(), private_key: this.privateKey, environment: this.environment,
    }).subscribe({
      next: c => {
        this.savingCredentials.set(false);
        this.privateKey = '';
        this.keyFileName.set('');
        this.credentials.set(c);
        this.notifications.showToastSuccess('bank.credentials.saved');
      },
      error: err => {
        this.savingCredentials.set(false);
        this.notifications.showToastError(bankErrorKey(err));
      },
    });
  }

  removeCredentials(): void {
    this.bankService.deleteBankCredentials().subscribe({
      next: () => {
        this.credentials.set({has_credentials: false});
        this.applicationId = '';
        this.notifications.showToastSuccess('bank.credentials.removed');
      },
      error: err => this.notifications.showToastError(bankErrorKey(err)),
    });
  }

  copyRedirectUrl(): void {
    navigator.clipboard?.writeText(this.redirectUrl).then(
      () => this.notifications.showToastSuccess('bank.copied'),
      () => undefined,
    );
  }

  severity(status: ModelsBankConnection['status']) {
    return bankStatusSeverity(status);
  }

  daysLeft(c: ModelsBankConnection): number | null {
    return daysUntil(c.valid_until);
  }

  /** i18n key of the expiry text ("expires in N d", "expired", ...). */
  expiryLabel(c: ModelsBankConnection): string {
    const days = this.daysLeft(c);
    if (days === null) {
      return 'bank.connections.no-expiry';
    }
    if (days <= 0 || c.status === 'expired') {
      return 'bank.connections.expired';
    }
    return 'bank.connections.expires-in';
  }

  renew(c: ModelsBankConnection): void {
    this.busy.set(c.id + ':renew');
    this.bankService.renewBankConnection(c.id!).subscribe({
      next: res => {
        if (res.url) {
          this.redirect(res.url);
        } else {
          this.busy.set(null);
        }
      },
      error: err => {
        this.busy.set(null);
        this.notifications.showToastError(bankErrorKey(err));
      },
    });
  }

  sync(c: ModelsBankConnection): void {
    this.busy.set(c.id + ':sync');
    this.bankService.syncBankConnection(c.id!).subscribe({
      next: res => {
        this.busy.set(null);
        if (res.connection) {
          this.connections.update(list => list.map(x => x.id === c.id ? res.connection! : x));
        }
        this.notifications.showToastSuccess('bank.connections.synced', {imported: res.imported ?? 0, duplicates: res.duplicates ?? 0});
      },
      error: err => {
        this.busy.set(null);
        this.notifications.showToastError(bankErrorKey(err));
      },
    });
  }

  askDelete(c: ModelsBankConnection): void {
    this.archiveAccounts = false;
    this.deleting.set(c);
  }

  confirmDelete(): void {
    const c = this.deleting();
    if (!c?.id) {
      return;
    }
    this.busy.set('delete');
    this.bankService.deleteBankConnection(c.id, this.archiveAccounts).subscribe({
      next: () => {
        this.busy.set(null);
        this.deleting.set(null);
        this.connections.update(list => list.filter(x => x.id !== c.id));
        this.notifications.showToastSuccess('bank.delete.success', {name: c.aspsp_name});
      },
      error: err => {
        this.busy.set(null);
        this.notifications.showToastError(bankErrorKey(err));
      },
    });
  }

  /** Sends the browser to the bank authorization page. */
  redirect(url: string): void {
    window.location.assign(url);
  }
}
