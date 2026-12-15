import {Component, computed, inject, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {TranslatePipe} from '@ngx-translate/core';
import {Select} from 'primeng/select';
import {ToggleSwitch} from 'primeng/toggleswitch';
import {UserService} from '@core/api';
import {AuthService} from '@core/services/auth.service';
import {LanguageSelectorComponent} from '@shared/components/language-selector/language-selector.component';
import {ThemeSelectorComponent} from '@shared/components/theme-selector/theme-selector.component';
import {PrivacyService} from '@shared/services/privacy.service';
import {DateFormatService} from '@shared/services/date-format.service';
import {DATE_FORMAT_PREFERENCES, DateFormatPreference, formatUtcDate} from '@shared/utils/date';
import {TranslateService} from '@ngx-translate/core';
import {NotificationService} from '@shared/services/notification.service';
import {handleErrors} from '@shared/utils/errors';

/** Currencies with published daily reference rates (ECB via Frankfurter). */
export const ANALYSIS_CURRENCIES = [
  'AUD', 'BGN', 'BRL', 'CAD', 'CHF', 'CNY', 'CZK', 'DKK', 'EUR', 'GBP', 'HKD', 'HUF', 'IDR', 'ILS', 'INR',
  'ISK', 'JPY', 'KRW', 'MXN', 'MYR', 'NOK', 'NZD', 'PHP', 'PLN', 'RON', 'SEK', 'SGD', 'THB', 'TRY', 'USD', 'ZAR',
];

/** Application settings (appearance, analysis currency, privacy), separate from the user profile. */
@Component({
  selector: 'app-settings',
  imports: [TranslatePipe, FormsModule, RouterLink, Select, ToggleSwitch, LanguageSelectorComponent, ThemeSelectorComponent],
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

      <a routerLink="/settings/notifications" class="flex items-center justify-between gap-4 p-5 sm:p-6 rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900/40 no-underline text-inherit hover:border-primary-500">
        <span class="flex flex-col gap-0.5">
          <span class="text-sm font-medium">{{ 'notification-settings.title' | translate }}</span>
          <span class="text-xs text-surface-500 dark:text-surface-400">{{ 'notification-settings.subtitle' | translate }}</span>
        </span>
        <i class="pi pi-chevron-right text-surface-400"></i>
      </a>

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
