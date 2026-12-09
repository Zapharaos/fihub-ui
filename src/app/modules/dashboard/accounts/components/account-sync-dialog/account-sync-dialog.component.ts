import {Component, EventEmitter, Input, OnChanges, Output, SimpleChanges} from '@angular/core';
import {FormsModule} from "@angular/forms";
import {TranslatePipe} from "@ngx-translate/core";
import {finalize} from "rxjs";
import {Dialog} from "primeng/dialog";
import {Button} from "primeng/button";
import {Select} from "primeng/select";
import {InputText} from "primeng/inputtext";
import {Message} from "primeng/message";
import {Skeleton} from "primeng/skeleton";
import {Tag} from "primeng/tag";
import {ToggleSwitch} from "primeng/toggleswitch";
import {TableLazyLoadEvent, TableModule} from "primeng/table";
import {Tab, TabList, TabPanel, TabPanels, Tabs} from "primeng/tabs";
import {ModelsAccount, ModelsAccountBalance, ModelsSyncProvider, ModelsSyncRun, ModelsSyncSettings, SyncService} from "@core/api";
import {isValidAddress, syncErrorKey, syncStatusSeverity} from "../../sync.utils";
import {NotificationService} from "@shared/services/notification.service";
import {ConfirmService} from "@shared/services/confirm.service";
import {handleErrors, ResponseError} from "@shared/utils/errors";
import {UtcDatePipe} from "@shared/pipes/utc-date.pipe";
import {DecimalAmountPipe} from "@shared/pipes/decimal-amount.pipe";

export const RUNS_PAGE_SIZE = 10;

/** Sync settings of an account (provider, addresses, auto sync), connection test, runs history and balances. */
@Component({
  selector: 'app-account-sync-dialog',
  imports: [
    FormsModule, TranslatePipe, Dialog, Button, Select, InputText, Message, Skeleton, Tag, ToggleSwitch, TableModule,
    Tabs, TabList, Tab, TabPanels, TabPanel, UtcDatePipe, DecimalAmountPipe,
  ],
  templateUrl: './account-sync-dialog.component.html',
})
export class AccountSyncDialogComponent implements OnChanges {

  protected readonly syncErrorKey = syncErrorKey;
  protected readonly syncStatusSeverity = syncStatusSeverity;
  protected readonly runsPageSize = RUNS_PAGE_SIZE;

  @Input() visible = false;
  @Input() account: ModelsAccount | null = null;
  @Output() visibleChange = new EventEmitter<boolean>();
  /** Settings saved / disabled: the account list must be refreshed. */
  @Output() saved = new EventEmitter<void>();
  /** The user wants to edit the API keys (account edit dialog). */
  @Output() editCredentials = new EventEmitter<void>();

  providers: ModelsSyncProvider[] = [];
  settings: ModelsSyncSettings | null = null;
  loading = false;
  saving = false;
  testing = false;
  testResult: { ok: boolean, code?: string } | null = null;
  formError: string | null = null;

  provider: string | null = null;
  addresses: string[] = [];
  newAddress = '';
  autoSync = false;

  runs: ModelsSyncRun[] = [];
  runsTotal = 0;
  runsLoading = false;

  balances: ModelsAccountBalance[] = [];
  balancesLoading = false;

  constructor(
    private syncService: SyncService,
    private notificationService: NotificationService,
    private confirmService: ConfirmService,
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['visible'] || changes['account']) && this.visible && this.account?.id) {
      this.load();
    }
  }

  get accountId(): string {
    return this.account?.id ?? '';
  }

  /** Providers compatible with the account type (unavailable ones are disabled). */
  compatibleProviders: (ModelsSyncProvider & { disabled: boolean })[] = [];

  setProviders(providers: ModelsSyncProvider[]) {
    this.providers = providers;
    const type = this.account?.type;
    this.compatibleProviders = providers
      .filter(p => !type || (p.account_types ?? []).includes(type))
      .map(p => ({...p, disabled: !p.available}));
  }

  get selectedProvider(): ModelsSyncProvider | undefined {
    return this.providers.find(p => p.id === this.provider);
  }

  get needsAddresses(): boolean {
    return !!this.selectedProvider?.config?.needs_addresses;
  }

  get needsCredentials(): boolean {
    return !!this.selectedProvider?.config?.needs_credentials;
  }

  get invalidAddresses(): string[] {
    return this.addresses.filter(a => !isValidAddress(this.provider, a));
  }

  get canSave(): boolean {
    return !!this.selectedProvider?.available && !this.saving
      && (!this.needsAddresses || (this.addresses.length > 0 && this.invalidAddresses.length === 0))
      && (!this.needsCredentials || !!this.account?.has_credentials);
  }

  load() {
    this.loading = true;
    this.testResult = null;
    this.formError = null;
    this.newAddress = '';
    this.syncService.listSyncProviders().subscribe({
      next: providers => this.setProviders(providers ?? []),
      error: (error: ResponseError) => handleErrors(error, this.notificationService),
    });
    this.syncService.getAccountSync(this.accountId).pipe(finalize(() => this.loading = false)).subscribe({
      next: settings => this.applySettings(settings),
      error: (error: ResponseError) => {
        this.applySettings(null);
        if (error?.status !== 404) {
          handleErrors(error, this.notificationService);
        }
      },
    });
  }

  applySettings(settings: ModelsSyncSettings | null) {
    this.settings = settings;
    this.provider = settings?.provider ?? null;
    this.addresses = [...(settings?.config?.addresses ?? [])];
    this.autoSync = settings?.auto_sync ?? false;
  }

  onProviderChange(provider: string | null) {
    this.provider = provider;
    this.testResult = null;
    this.formError = null;
  }

  // Addresses

  isValidAddress(address: string): boolean {
    return isValidAddress(this.provider, address);
  }

  addAddress() {
    const address = this.newAddress.trim();
    if (!address || this.addresses.includes(address)) {
      this.newAddress = '';
      return;
    }
    this.addresses = [...this.addresses, address];
    this.newAddress = '';
  }

  removeAddress(index: number) {
    this.addresses = this.addresses.filter((_, i) => i !== index);
  }

  // Save / disable / test

  save() {
    if (!this.canSave || !this.provider) {
      return;
    }
    this.saving = true;
    this.formError = null;
    this.syncService.setAccountSync(this.accountId, {
      provider: this.provider,
      config: this.needsAddresses ? {addresses: this.addresses} : {},
      auto_sync: this.autoSync,
    }).pipe(finalize(() => this.saving = false)).subscribe({
      next: settings => {
        this.applySettings(settings);
        this.notificationService.showToastSuccess('accounts.sync.messages.save-success');
        this.saved.emit();
      },
      error: (error: ResponseError) => handleErrors(error, this.notificationService,
        e => this.formError = syncErrorKey(e.error?.message)),
    });
  }

  onDisable(event: Event) {
    this.confirmService.showDeleteConfirmation({
      event,
      message: 'accounts.sync.messages.disable-confirmation',
      acceptLabel: 'accounts.sync.disable',
      accept: () => this.disable(),
    });
  }

  disable() {
    this.saving = true;
    this.syncService.deleteAccountSync(this.accountId).pipe(finalize(() => this.saving = false)).subscribe({
      next: () => {
        this.applySettings(null);
        this.notificationService.showToastSuccess('accounts.sync.messages.disable-success');
        this.saved.emit();
      },
      error: (error: ResponseError) => handleErrors(error, this.notificationService),
    });
  }

  test() {
    this.testing = true;
    this.testResult = null;
    this.syncService.testAccountSync(this.accountId).pipe(finalize(() => this.testing = false)).subscribe({
      next: result => this.testResult = {ok: result?.ok !== false},
      error: (error: ResponseError) => {
        if (error.status === 400) {
          this.testResult = {ok: false, code: syncErrorKey(error.error?.message)};
          return;
        }
        handleErrors(error, this.notificationService);
      },
    });
  }

  // History

  loadRuns(event?: TableLazyLoadEvent) {
    // The lazy table fires on creation, before any account is selected
    if (!this.accountId) return;
    const first = event?.first ?? 0;
    const rows = event?.rows ?? RUNS_PAGE_SIZE;
    this.runsLoading = true;
    this.syncService.listAccountSyncRuns(this.accountId, undefined, undefined, undefined, undefined, undefined, Math.floor(first / rows) + 1, rows)
      .pipe(finalize(() => this.runsLoading = false)).subscribe({
        next: page => {
          this.runs = page.items ?? [];
          this.runsTotal = page.total ?? this.runs.length;
        },
        error: (error: ResponseError) => handleErrors(error, this.notificationService),
      });
  }

  // Balances

  loadBalances() {
    this.balancesLoading = true;
    this.syncService.listAccountBalances(this.accountId).pipe(finalize(() => this.balancesLoading = false)).subscribe({
      next: balances => this.balances = balances ?? [],
      error: (error: ResponseError) => handleErrors(error, this.notificationService),
    });
  }

  onTabChange(tab: string | number | undefined) {
    if (tab === 'balances') {
      this.loadBalances();
    } else if (tab === 'history') {
      this.loadRuns();
    }
  }

  goToCredentials() {
    this.close();
    this.editCredentials.emit();
  }

  close() {
    this.visible = false;
    this.visibleChange.emit(false);
  }
}
