import {Component, computed, inject, input, model, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {TranslatePipe} from '@ngx-translate/core';
import {Dialog} from 'primeng/dialog';
import {Select} from 'primeng/select';
import {InputText} from 'primeng/inputtext';
import {Button} from 'primeng/button';
import {Tag} from 'primeng/tag';
import {Skeleton} from 'primeng/skeleton';
import {BankService, ModelsBankASPSP} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {BANK_COUNTRIES, bankErrorKey} from '@shared/utils/bank';

/** Add-bank wizard: country, then searchable bank list, then redirect to the bank. */
@Component({
  selector: 'app-add-bank-wizard',
  imports: [FormsModule, TranslatePipe, Dialog, Select, InputText, Button, Tag, Skeleton],
  template: `
    <p-dialog [header]="'bank.wizard.title' | translate" [(visible)]="visible" [modal]="true" [style]="{width: '36rem'}"
              [breakpoints]="{'640px': '95vw'}" (onShow)="onShow()">
      <div class="flex flex-col gap-4">
        <div class="flex flex-col gap-1">
          <label for="bank-country" class="text-sm font-medium">{{ 'bank.wizard.country' | translate }}</label>
          <p-select inputId="bank-country" size="small" appendTo="body" styleClass="w-full" [options]="countryOptions()"
                    optionLabel="label" optionValue="value" [filter]="true" [ngModel]="country()"
                    (onChange)="selectCountry($event.value)" />
        </div>
        @if (country()) {
          <div class="flex flex-col gap-1">
            <label for="bank-search" class="text-sm font-medium">{{ 'bank.wizard.bank' | translate }}</label>
            <input pInputText id="bank-search" pSize="small" class="w-full" [placeholder]="'bank.wizard.search' | translate"
                   [ngModel]="query()" (ngModelChange)="query.set($event)" />
          </div>
          <div class="flex flex-col max-h-80 overflow-y-auto rounded-lg border border-surface-200 dark:border-surface-800 divide-y divide-surface-200 dark:divide-surface-800">
            @if (loading()) {
              @for (i of [1, 2, 3]; track i) {
                <div class="p-3"><p-skeleton height="1.5rem" /></div>
              }
            } @else {
              @for (bank of filtered(); track bank.name) {
                <button type="button" class="bank-option flex items-center gap-3 p-3 text-left hover:bg-surface-100 dark:hover:bg-surface-800 disabled:opacity-50"
                        [disabled]="connecting() !== null" (click)="connect(bank)">
                  @if (bank.logo) {
                    <img [src]="bank.logo" alt="" class="w-8 h-8 object-contain rounded" />
                  } @else {
                    <i class="pi pi-building w-8 text-center"></i>
                  }
                  <span class="flex-1 text-sm">{{ bank.name }}</span>
                  @if (bank.beta) {
                    <p-tag severity="secondary" [value]="'bank.wizard.beta' | translate" />
                  }
                  @if (connecting() === bank.name) {
                    <i class="pi pi-spin pi-spinner"></i>
                  }
                </button>
              } @empty {
                <div class="p-4 text-sm text-surface-500">{{ 'bank.wizard.empty' | translate }}</div>
              }
            }
          </div>
          <p class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'bank.wizard.redirect-notice' | translate }}</p>
        }
      </div>
      <ng-template #footer>
        <p-button [label]="'actions.cancel' | translate" severity="secondary" [text]="true" (onClick)="visible.set(false)" />
      </ng-template>
    </p-dialog>
  `,
})
export class AddBankWizardComponent {
  private readonly bankService = inject(BankService);
  private readonly notifications = inject(NotificationService);

  readonly visible = model(false);
  /** Default country (ISO code). */
  readonly defaultCountry = input('FR');

  readonly country = signal<string | null>(null);
  readonly query = signal('');
  readonly banks = signal<ModelsBankASPSP[]>([]);
  readonly loading = signal(false);
  readonly connecting = signal<string | null>(null);

  readonly countryOptions = computed(() => {
    const names = typeof Intl !== 'undefined' && 'DisplayNames' in Intl ? new Intl.DisplayNames(undefined, {type: 'region'}) : null;
    return BANK_COUNTRIES.map(value => ({value, label: names?.of(value) ?? value}))
      .sort((a, b) => a.label.localeCompare(b.label));
  });

  readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    return q ? this.banks().filter(b => (b.name ?? '').toLowerCase().includes(q) || (b.bic ?? '').toLowerCase().includes(q)) : this.banks();
  });

  onShow(): void {
    if (!this.country()) {
      this.selectCountry(this.defaultCountry());
    }
  }

  selectCountry(country: string): void {
    this.country.set(country);
    this.query.set('');
    this.banks.set([]);
    this.loading.set(true);
    this.bankService.listBankASPSPs(country).subscribe({
      next: banks => {
        this.banks.set([...banks].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '')));
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.notifications.showToastError(bankErrorKey(err));
      },
    });
  }

  connect(bank: ModelsBankASPSP): void {
    if (!bank.name || !this.country()) {
      return;
    }
    this.connecting.set(bank.name);
    this.bankService.startBankConnection({aspsp_name: bank.name, aspsp_country: bank.country ?? this.country()!}).subscribe({
      next: res => {
        if (res.url) {
          this.redirect(res.url);
        } else {
          this.connecting.set(null);
          this.notifications.showToastError('bank.errors.unknown');
        }
      },
      error: err => {
        this.connecting.set(null);
        this.notifications.showToastError(bankErrorKey(err));
      },
    });
  }

  /** Sends the browser to the bank authorization page. */
  redirect(url: string): void {
    window.location.assign(url);
  }
}
