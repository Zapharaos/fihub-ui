import {Component, inject, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {TranslatePipe} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {Dialog} from 'primeng/dialog';
import {InputText} from 'primeng/inputtext';
import {InputOtp} from 'primeng/inputotp';
import {Message} from 'primeng/message';
import {Skeleton} from 'primeng/skeleton';
import {ModelsTwoFactorStatus, TwoFactorService} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {AuthService} from '@core/services/auth.service';
import {UtcDatePipe} from '@shared/pipes/utc-date.pipe';
import {handleErrors, ResponseError} from '@shared/utils/errors';
import {RecoveryCodesComponent} from '@modules/profile/components/two-factor/recovery-codes.component';
import {isCompleteCode} from '@modules/profile/components/two-factor/code-input';

/** Below this number of unused recovery codes, the user is invited to regenerate them. */
export const LOW_RECOVERY_CODES = 3;

/** Action protected by a code prompt. */
export type TwoFactorCodeAction = 'disable' | 'regenerate';

/**
 * Security tab: one row per setting (email, password, two-factor authentication, recovery codes).
 * Changing the email or the password and enabling two-factor authentication open their own page;
 * disabling and regenerating the recovery codes only ask for a code, in a dialog.
 */
@Component({
  selector: 'app-security',
  imports: [TranslatePipe, FormsModule, RouterLink, Button, Dialog, InputText, InputOtp, Message, Skeleton, UtcDatePipe,
    RecoveryCodesComponent],
  template: `
    <section class="rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900/40
                    divide-y divide-surface-200 dark:divide-surface-800">

      <!-- Email -->
      <div class="flex flex-col sm:flex-row sm:items-center gap-4 p-6">
        <span [class]="rowIcon"><i class="pi pi-envelope"></i></span>
        <div class="flex flex-col gap-0.5 flex-1 min-w-0">
          <h2 class="text-sm font-semibold m-0">{{ 'profile.security.email.title' | translate }}</h2>
          <p class="text-xs text-surface-500 dark:text-surface-400 m-0 truncate">{{ email }}</p>
        </div>
        <p-button size="small" severity="secondary" routerLink="email" [label]="'profile.security.password.action' | translate"/>
      </div>

      <!-- Password -->
      <div class="flex flex-col sm:flex-row sm:items-center gap-4 p-6">
        <span [class]="rowIcon"><i class="pi pi-lock"></i></span>
        <div class="flex flex-col gap-0.5 flex-1 min-w-0">
          <h2 class="text-sm font-semibold m-0">{{ 'profile.security.password.title' | translate }}</h2>
          <p class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'profile.security.password.description' | translate }}</p>
        </div>
        <p-button size="small" severity="secondary" routerLink="password" [label]="'profile.security.password.action' | translate"/>
      </div>

      <!-- Two-factor authentication -->
      <div class="flex flex-col sm:flex-row sm:items-center gap-4 p-6">
        <span [class]="rowIcon"><i class="pi pi-shield"></i></span>
        <div class="flex flex-col gap-0.5 flex-1 min-w-0">
          <div class="flex items-center gap-2">
            <h2 class="text-sm font-semibold m-0">{{ 'profile.two-factor.title' | translate }}</h2>
            @if (status(); as s) {
              <span class="px-2 py-0.5 rounded-full text-[11px] font-medium"
                    [class]="s.enabled ? 'bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400'
                                       : 'bg-surface-200 dark:bg-surface-700 text-surface-500 dark:text-surface-400'">
                {{ (s.enabled ? 'profile.two-factor.enabled' : 'profile.two-factor.disabled') | translate }}
              </span>
            }
          </div>
          <p class="text-xs text-surface-500 dark:text-surface-400 m-0">
            @if (status()?.enabled && status()?.enabled_at) {
              {{ 'profile.two-factor.enabled-since' | translate }} {{ status()!.enabled_at | utcDate: dateTime }}
            } @else {
              {{ 'profile.two-factor.description' | translate }}
            }
          </p>
        </div>
        @if (loading()) {
          <p-skeleton width="6rem" height="2rem"/>
        } @else if (status()?.enabled) {
          <p-button size="small" severity="danger" [outlined]="true" (onClick)="openPrompt('disable')"
                    [label]="'profile.two-factor.disable' | translate"/>
        } @else if (status()) {
          <p-button size="small" routerLink="two-factor" [label]="'profile.two-factor.enable' | translate"/>
        }
      </div>

      <!-- Recovery codes (two-factor authentication enabled) -->
      @if (status()?.enabled) {
        <div class="flex flex-col sm:flex-row sm:items-center gap-4 p-6">
          <span [class]="rowIcon"><i class="pi pi-key"></i></span>
          <div class="flex flex-col gap-0.5 flex-1 min-w-0">
            <h2 class="text-sm font-semibold m-0">{{ 'profile.security.recovery.title' | translate }}</h2>
            <p class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'profile.security.recovery.description' | translate }}</p>
            <p class="text-xs m-0" [class]="lowRecoveryCodes() ? 'text-orange-600 dark:text-orange-400' : 'text-surface-500 dark:text-surface-400'">
              {{ 'profile.two-factor.recovery.remaining' | translate: {count: status()?.recovery_codes_remaining ?? 0} }}
              @if (lowRecoveryCodes()) {
                · {{ 'profile.two-factor.recovery.low' | translate }}
              }
            </p>
          </div>
          <p-button size="small" severity="secondary" (onClick)="openPrompt('regenerate')"
                    [label]="'profile.security.recovery.action' | translate"/>
        </div>
      }
    </section>

    <!-- Code prompt protecting disable / regenerate -->
    <p-dialog [modal]="true" [visible]="prompt() !== null" (visibleChange)="!$event && closePrompt()" [draggable]="false"
              [style]="{ width: '26rem' }"
              [header]="(prompt() === 'disable' ? 'profile.two-factor.disable-title' : 'profile.two-factor.recovery.regenerate') | translate">
      <form class="flex flex-col gap-3" (ngSubmit)="submitPrompt()">
        <p class="text-sm m-0 text-surface-600 dark:text-surface-300">
          {{ (prompt() === 'disable' ? 'profile.two-factor.prompt.disable' : 'profile.two-factor.prompt.regenerate') | translate }}
        </p>
        @if (promptRecovery()) {
          <label for="two-factor-prompt-recovery" class="text-sm font-medium">{{ 'auth.two-factor.recovery-label' | translate }}</label>
          <input pInputText id="two-factor-prompt-recovery" name="code" autocomplete="off" autocapitalize="off" spellcheck="false"
                 maxlength="11" placeholder="xxxxx-xxxxx" [(ngModel)]="code" fluid/>
        } @else {
          <label for="two-factor-prompt-code" class="text-sm font-medium">{{ 'auth.two-factor.code-label' | translate }}</label>
          <p-input-otp id="two-factor-prompt-code" name="code" [integerOnly]="true" [length]="6" class="flex justify-between"
                       [(ngModel)]="code" (onChange)="onOtpChange($event.value)"/>
        }
        @if (codeError()) {
          <p-message severity="error" variant="simple" size="small">{{ 'auth.two-factor.error.code-invalid' | translate }}</p-message>
        }
        @if (prompt() === 'disable') {
          <p-button [link]="true" size="small" styleClass="p-0 self-start" (onClick)="togglePromptRecovery()"
                    [label]="(promptRecovery() ? 'auth.two-factor.use-app' : 'auth.two-factor.use-recovery') | translate"/>
        }
        <div class="flex justify-end gap-2 pt-2">
          <p-button size="small" severity="secondary" [disabled]="busy()" (onClick)="closePrompt()" [label]="'actions.cancel' | translate"/>
          <p-button type="submit" size="small" [severity]="prompt() === 'disable' ? 'danger' : 'primary'" [loading]="busy()"
                    [disabled]="promptRecovery() ? !code.trim() : !isCompleteCode(code)"
                    [label]="(prompt() === 'disable' ? 'profile.two-factor.disable' : 'profile.security.recovery.action') | translate"/>
        </div>
      </form>
    </p-dialog>

    <!-- New recovery codes, shown once -->
    <p-dialog [modal]="true" [visible]="recoveryCodes() !== null" [closable]="false" [draggable]="false" [style]="{ width: '30rem' }"
              [header]="'profile.security.recovery.title' | translate">
      @if (recoveryCodes(); as codes) {
        <app-recovery-codes [codes]="codes"/>
        <div class="flex justify-end pt-4">
          <p-button size="small" icon="pi pi-check" (onClick)="closeRecoveryCodes()" [label]="'profile.two-factor.recovery.saved' | translate"/>
        </div>
      }
    </p-dialog>
  `,
})
export class SecurityComponent implements OnInit {
  private readonly api = inject(TwoFactorService);
  private readonly toast = inject(NotificationService);
  protected readonly email = inject(AuthService).currentUser?.email ?? '';

  protected readonly dateTime: Intl.DateTimeFormatOptions = {dateStyle: 'medium', timeStyle: 'short'};
  protected readonly isCompleteCode = isCompleteCode;
  protected readonly rowIcon = 'hidden sm:inline-flex items-center justify-center w-10 h-10 shrink-0 rounded-lg '
    + 'bg-surface-100 dark:bg-surface-800 text-surface-600 dark:text-surface-300';

  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly status = signal<ModelsTwoFactorStatus | null>(null);
  protected readonly recoveryCodes = signal<string[] | null>(null);
  protected readonly prompt = signal<TwoFactorCodeAction | null>(null);
  protected readonly codeError = signal(false);
  /** The disable dialog also accepts a recovery code */
  protected readonly promptRecovery = signal(false);
  protected code = '';

  ngOnInit(): void {
    this.load();
  }

  protected lowRecoveryCodes(): boolean {
    return (this.status()?.recovery_codes_remaining ?? 0) <= LOW_RECOVERY_CODES;
  }

  protected load(): void {
    this.loading.set(true);
    this.api.getTwoFactorStatus().subscribe({
      next: (status) => {
        this.status.set(status);
        this.loading.set(false);
      },
      error: (e: Error) => {
        this.loading.set(false);
        handleErrors(e, this.toast);
      },
    });
  }

  /** Same behaviour as the OTP forms: submits as soon as the 6 digits are typed */
  protected onOtpChange(value: unknown): void {
    if (typeof value === 'string' && isCompleteCode(value) && !this.busy()) {
      this.code = value;
      this.submitPrompt();
    }
  }

  protected togglePromptRecovery(): void {
    this.promptRecovery.update(v => !v);
    this.code = '';
    this.codeError.set(false);
  }

  protected openPrompt(action: TwoFactorCodeAction): void {
    this.promptRecovery.set(false);
    this.code = '';
    this.codeError.set(false);
    this.prompt.set(action);
  }

  protected closePrompt(): void {
    this.prompt.set(null);
    this.code = '';
  }

  protected submitPrompt(): void {
    const code = this.code.trim();
    const action = this.prompt();
    if (!code || !action || this.busy()) return;
    this.busy.set(true);
    this.codeError.set(false);
    const onError = (e: ResponseError) => {
      this.busy.set(false);
      handleErrors(e, this.toast, () => { this.codeError.set(true); if (!this.promptRecovery()) this.code = ''; });
    };

    if (action === 'disable') {
      this.api.disableTwoFactor({code}).subscribe({
        next: () => {
          this.busy.set(false);
          this.closePrompt();
          this.toast.showToastSuccess('profile.two-factor.messages.disabled');
          this.load();
        },
        error: onError,
      });
    } else {
      this.api.regenerateRecoveryCodes({code}).subscribe({
        next: (response) => {
          this.busy.set(false);
          this.closePrompt();
          this.recoveryCodes.set(response.recovery_codes ?? []);
        },
        error: onError,
      });
    }
  }

  protected closeRecoveryCodes(): void {
    this.recoveryCodes.set(null);
    this.load();
  }
}
