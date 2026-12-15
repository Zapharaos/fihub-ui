import {Component, computed, inject, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {TranslatePipe} from '@ngx-translate/core';
import {ToggleSwitch} from 'primeng/toggleswitch';
import {InputNumber} from 'primeng/inputnumber';
import {Message} from 'primeng/message';
import {ModelsUserPreferences, UserService} from '@core/api';
import {AuthService} from '@core/services/auth.service';
import {NotificationService} from '@shared/services/notification.service';
import {handleErrors, ResponseError} from '@shared/utils/errors';

/** Boolean alert preferences, in display order. */
export const ALERT_TOGGLES = ['alert_strong_move', 'alert_sync_broken', 'alert_missing_price', 'alert_consent_expiring'] as const;
/** Periodic recap preferences (opt-in), in display order. */
export const RECAP_TOGGLES = ['recap_daily', 'recap_weekly', 'recap_monthly', 'recap_yearly'] as const;
export type AlertToggle = typeof ALERT_TOGGLES[number] | typeof RECAP_TOGGLES[number];

/** Default strong move threshold (percent). */
export const DEFAULT_ALERT_THRESHOLD = 5;

/** Whether a strong move threshold is valid (percent, > 0 and <= 100). */
export function isValidAlertThreshold(value: number | null | undefined): value is number {
  return typeof value === 'number' && isFinite(value) && value > 0 && value <= 100;
}

/** Whether an alert preference is on (alerts are on until the user turns them off). */
export function isAlertEnabled(user: ModelsUserPreferences | null | undefined, key: string): boolean {
  const recap = key.replace(/^portfolio_/, ''); // recap events (portfolio_recap_daily) map to their preference
  if ((RECAP_TOGGLES as readonly string[]).includes(recap)) {
    return user?.[recap as AlertToggle] ?? false; // recaps are opt-in
  }
  return !(ALERT_TOGGLES as readonly string[]).includes(key) || (user?.[key as AlertToggle] ?? true);
}

/** Which alerts are raised at all (and the strong move threshold): stored in the user preferences. */
@Component({
  selector: 'app-alert-settings',
  host: {class: 'flex flex-col gap-8'},
  imports: [TranslatePipe, FormsModule, ToggleSwitch, InputNumber, Message],
  template: `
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

  `,
})
export class AlertSettingsComponent {
  private readonly auth = inject(AuthService);
  private readonly userService = inject(UserService);
  private readonly toast = inject(NotificationService);
  protected readonly alertToggles = ALERT_TOGGLES;
  protected readonly savingAlerts = signal(false);
  protected readonly thresholdInvalid = signal(false);
  protected readonly threshold = computed(() => this.auth.user()?.alert_move_threshold ?? DEFAULT_ALERT_THRESHOLD);

  protected alertEnabled(key: AlertToggle): boolean {
    return isAlertEnabled(this.auth.user(), key);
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
}
