import {Component, computed, inject, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {TranslatePipe} from '@ngx-translate/core';
import {Select} from 'primeng/select';
import {ToggleSwitch} from 'primeng/toggleswitch';
import {InputNumber} from 'primeng/inputnumber';
import {Message} from 'primeng/message';
import {ModelsUserPreferences, UserService} from '@core/api';
import {AuthService} from '@core/services/auth.service';
import {LanguageSelectorComponent} from '@shared/components/language-selector/language-selector.component';
import {ThemeSelectorComponent} from '@shared/components/theme-selector/theme-selector.component';
import {PrivacyService} from '@shared/services/privacy.service';
import {DateFormatService} from '@shared/services/date-format.service';
import {DATE_FORMAT_PREFERENCES, DateFormatPreference, formatUtcDate} from '@shared/utils/date';
import {TranslateService} from '@ngx-translate/core';
import {NotificationService} from '@shared/services/notification.service';
import {handleErrors, ResponseError} from '@shared/utils/errors';

/** Boolean alert preferences, in display order. */
export const ALERT_TOGGLES = ['alert_strong_move', 'alert_sync_broken', 'alert_missing_price', 'alert_consent_expiring'] as const;
export type AlertToggle = typeof ALERT_TOGGLES[number];

/** Default strong move threshold (percent). */
export const DEFAULT_ALERT_THRESHOLD = 5;

/** Whether a strong move threshold is valid (percent, > 0 and <= 100). */
export function isValidAlertThreshold(value: number | null | undefined): value is number {
  return typeof value === 'number' && isFinite(value) && value > 0 && value <= 100;
}

/** Currencies with published daily reference rates (ECB via Frankfurter). */
export const ANALYSIS_CURRENCIES = [
  'AUD', 'BGN', 'BRL', 'CAD', 'CHF', 'CNY', 'CZK', 'DKK', 'EUR', 'GBP', 'HKD', 'HUF', 'IDR', 'ILS', 'INR',
  'ISK', 'JPY', 'KRW', 'MXN', 'MYR', 'NOK', 'NZD', 'PHP', 'PLN', 'RON', 'SEK', 'SGD', 'THB', 'TRY', 'USD', 'ZAR',
];

/** Application settings (appearance, analysis currency, privacy), separate from the user profile. */
@Component({
  selector: 'app-settings',
  imports: [TranslatePipe, FormsModule, Select, ToggleSwitch, InputNumber, Message, LanguageSelectorComponent, ThemeSelectorComponent],
  template: `
    <div class="flex flex-col gap-8">
      <header class="flex flex-col gap-1">
        <h1 class="text-xl font-semibold tracking-tight m-0">{{ 'settings.title' | translate }}</h1>
        <p class="text-sm text-surface-500 dark:text-surface-400 m-0">{{ 'settings.sub-title' | translate }}</p>
      </header>

      <section class="rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900/40 divide-y divide-surface-200 dark:divide-surface-800">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-5 sm:p-6">
          <div class="flex flex-col gap-0.5">
            <span class="text-sm font-medium">{{ 'settings.theme.title' | translate }}</span>
            <span class="text-xs text-surface-500 dark:text-surface-400">{{ 'settings.theme.description' | translate }}</span>
          </div>
          <app-theme-selector class="self-start sm:self-auto" />
        </div>
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-5 sm:p-6">
          <div class="flex flex-col gap-0.5">
            <span class="text-sm font-medium">{{ 'settings.language' | translate }}</span>
            <span class="text-xs text-surface-500 dark:text-surface-400">{{ 'settings.appearance.sub-title' | translate }}</span>
          </div>
          <div class="w-full sm:w-48">
            <app-language-selector />
          </div>
        </div>
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-5 sm:p-6">
          <div class="flex flex-col gap-0.5">
            <label for="date-format" class="text-sm font-medium">{{ 'settings.date-format.title' | translate }}</label>
            <span class="text-xs text-surface-500 dark:text-surface-400">{{ 'settings.date-format.description' | translate }}</span>
          </div>
          <div class="w-full sm:w-64">
            <p-select inputId="date-format" size="small" appendTo="body" styleClass="w-full" [options]="dateFormats"
                      optionLabel="label" optionValue="value" [ariaLabel]="dateFormatLabel(dateFormat.preference())" [ngModel]="dateFormat.preference()" (onChange)="onDateFormatChange($event.value)" />
          </div>
        </div>
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-5 sm:p-6">
          <div class="flex flex-col gap-0.5">
            <span class="text-sm font-medium">{{ 'settings.analysis-currency.title' | translate }}</span>
            <span class="text-xs text-surface-500 dark:text-surface-400">{{ 'settings.analysis-currency.description' | translate }}</span>
          </div>
          <div class="w-full sm:w-64">
            <p-select size="small" appendTo="body" styleClass="w-full" [options]="currencies" [ngModel]="analysisCurrency()"
                      [disabled]="savingCurrency()" [filter]="true"
                      (onChange)="onCurrencyChange($event.value)" />
          </div>
        </div>
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-5 sm:p-6">
          <div class="flex flex-col gap-0.5">
            <span class="text-sm font-medium">{{ 'privacy.hideAll' | translate }}</span>
            <span class="text-xs text-surface-500 dark:text-surface-400">{{ 'privacy.hideAllDesc' | translate }}</span>
          </div>
          <p-toggleswitch [ngModel]="privacy.hideAmounts()" [disabled]="savingPrivacy()"
                          (onChange)="onHideChange($event.checked)" />
        </div>
      </section>

      <section class="flex flex-col gap-3">
        <div class="flex flex-col gap-0.5">
          <h2 class="text-base font-semibold m-0">{{ 'settings.alerts.title' | translate }}</h2>
          <p class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'settings.alerts.description' | translate }}</p>
        </div>
        <div class="rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900/40 divide-y divide-surface-200 dark:divide-surface-800">
          @for (key of alertToggles; track key) {
            <div class="flex flex-col gap-3 p-5 sm:p-6">
              <div class="flex flex-row items-center justify-between gap-4">
                <label class="flex flex-col gap-0.5" [for]="'alert-' + key">
                  <span class="text-sm font-medium">{{ 'settings.alerts.' + key + '.title' | translate }}</span>
                  <span class="text-xs text-surface-500 dark:text-surface-400">{{ 'settings.alerts.' + key + '.description' | translate }}</span>
                </label>
                <p-toggleswitch [inputId]="'alert-' + key" [ngModel]="alertEnabled(key)" [disabled]="savingAlerts()"
                                (onChange)="onToggle(key, $event.checked)" />
              </div>
              @if (key === 'alert_strong_move' && alertEnabled(key)) {
                <div class="flex flex-col sm:flex-row sm:items-center gap-2">
                  <label for="alert-threshold" class="text-sm">{{ 'settings.alerts.threshold' | translate }}</label>
                  <p-inputnumber inputId="alert-threshold" [ngModel]="threshold()" (onBlur)="onThresholdBlur($event)" suffix=" %"
                                 [min]="0.1" [max]="100" [minFractionDigits]="0" [maxFractionDigits]="2" [disabled]="savingAlerts()" size="small" />
                </div>
                @if (thresholdInvalid()) {
                  <p-message severity="error" variant="simple" size="small">{{ 'settings.alerts.threshold-invalid' | translate }}</p-message>
                }
              }
            </div>
          }
        </div>
      </section>
    </div>
  `,
})
export class SettingsComponent {
  protected readonly privacy = inject(PrivacyService);
  protected readonly dateFormat = inject(DateFormatService);
  private readonly translate = inject(TranslateService);
  // `label` is a getter so it follows language changes (used for display and accessibility)
  protected readonly dateFormats = DATE_FORMAT_PREFERENCES.map(value => {
    const label = () => this.dateFormatLabel(value);
    return {value, get label() { return label(); }};
  });
  /** Example date shown next to each format. */
  private readonly sampleDate = '2026-12-31T14:30:00Z';
  private readonly auth = inject(AuthService);
  private readonly userService = inject(UserService);
  private readonly toast = inject(NotificationService);

  protected readonly currencies = ANALYSIS_CURRENCIES;
  protected readonly analysisCurrency = computed(() => this.auth.user()?.analysis_currency || 'EUR');
  protected readonly savingCurrency = signal(false);
  protected readonly savingPrivacy = signal(false);

  protected readonly alertToggles = ALERT_TOGGLES;
  protected readonly savingAlerts = signal(false);
  protected readonly thresholdInvalid = signal(false);
  protected readonly threshold = computed(() => this.auth.user()?.alert_move_threshold ?? DEFAULT_ALERT_THRESHOLD);

  protected alertEnabled(key: AlertToggle): boolean {
    return this.auth.user()?.[key] ?? true;
  }

  protected onToggle(key: AlertToggle, enabled: boolean): void {
    this.saveAlerts({[key]: enabled});
  }

  protected onThresholdBlur(event: Event): void {
    const raw = (event.target as HTMLInputElement | null)?.value ?? '';
    const value = parseFloat(raw.replace(/[^\d,.-]/g, '').replace(',', '.'));
    if (!isValidAlertThreshold(value)) {
      this.thresholdInvalid.set(true);
      return;
    }
    this.thresholdInvalid.set(false);
    if (value !== this.threshold()) {
      this.saveAlerts({alert_move_threshold: value});
    }
  }

  protected saveAlerts(preferences: ModelsUserPreferences): void {
    this.savingAlerts.set(true);
    this.userService.updateUserPreferences(preferences).subscribe({
      next: (user) => {
        this.auth.currentUser = user;
        this.savingAlerts.set(false);
        this.toast.showToastSuccess('settings.saved');
      },
      error: (error: ResponseError) => {
        this.savingAlerts.set(false);
        handleErrors(error, this.toast, () => {
          if ((error.error?.message ?? '') === 'alert-threshold-invalid') {
            this.thresholdInvalid.set(true);
          } else {
            this.toast.showToastError('http.400.detail', undefined, 'http.400.summary');
          }
        });
      },
    });
  }

  /** e.g. "Jour/Mois/Année — 31/12/2026". */
  protected dateFormatLabel(format: DateFormatPreference): string {
    const lang = this.translate.getCurrentLang() ?? 'en';
    const sample = formatUtcDate(this.sampleDate, lang, {dateStyle: 'medium'}, format);
    return `${this.translate.instant('settings.date-format.options.' + format)} — ${sample}`;
  }

  protected onDateFormatChange(format: DateFormatPreference): void {
    this.dateFormat.set(format).subscribe({
      next: () => this.toast.showToastSuccess('settings.saved'),
      error: (error: Error) => handleErrors(error, this.toast),
    });
  }

  protected onCurrencyChange(currency: string): void {
    this.savingCurrency.set(true);
    this.userService.updateUserPreferences({analysis_currency: currency}).subscribe({
      next: (user) => {
        this.auth.currentUser = user;
        this.savingCurrency.set(false);
        this.toast.showToastSuccess('settings.saved');
      },
      error: (error: Error) => {
        this.savingCurrency.set(false);
        handleErrors(error, this.toast);
      },
    });
  }

  protected onHideChange(hide: boolean): void {
    this.savingPrivacy.set(true);
    this.privacy.setHideAmounts(hide).subscribe({
      next: () => this.savingPrivacy.set(false),
      error: (error: Error) => {
        this.savingPrivacy.set(false);
        handleErrors(error, this.toast);
      },
    });
  }
}
