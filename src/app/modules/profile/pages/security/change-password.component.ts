import {Component, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {TranslatePipe} from '@ngx-translate/core';
import {FormGroup} from "@angular/forms";
import {Router} from "@angular/router";
import {firstValueFrom} from "rxjs";
import {Step, StepList, Stepper} from 'primeng/stepper';
import {Skeleton} from 'primeng/skeleton';
import {AuthFlowComponent, AuthFlowStep} from "@shared/components/auth-flow/auth-flow.component";
import {AuthOtpStore, AuthRequestKey} from "@shared/stores/auth-otp.service";
import {AuthService, TwoFactorService} from "@core/api";
import {NotificationService} from "@shared/services/notification.service";
import {LanguageService} from "@shared/services/language.service";
import {handleErrors} from "@shared/utils/errors";
import {SecurityPageHeaderComponent} from "./security-page-header.component";

/** Where the verification code of the password change comes from */
export type PasswordChangeMethod = 'email' | 'totp';

/** Displayed steps: the verification (one or two form steps) then the new password */
export enum PasswordChangeStep {
  Verify = 1,
  Password = 2,
}

/**
 * Change password page, opened from the Security tab.
 * Step 1 confirms it's the user: the authenticator code when two-factor authentication is enabled (no email),
 * otherwise an email code the user asks for. Step 2 sets the new password.
 */
@Component({
  selector: 'app-change-password',
  imports: [AuthFlowComponent, TranslatePipe, Stepper, StepList, Step, Skeleton, SecurityPageHeaderComponent],
  template: `
    <div class="flex flex-col gap-6">
      <app-security-page-header title="profile.security.password.page-title"
                                [description]="method() === 'totp' ? 'profile.security.description-totp' : 'profile.security.description'"/>

      <section class="rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900/40 p-6 sm:p-8 flex flex-col gap-8">
        <p-stepper [value]="step()" [linear]="true" class="w-full max-w-[32rem] self-center">
          <p-step-list>
            <p-step [value]="Step.Verify">{{ 'profile.security.steps.verify' | translate }}</p-step>
            <p-step [value]="Step.Password">{{ 'profile.security.steps.password' | translate }}</p-step>
          </p-step-list>
        </p-stepper>

        @switch (method()) {
          @case ('totp') {
            <app-auth-flow [steps]="totpSteps" [authRequestKey]="totpKey"/>
          }
          @case ('email') {
            <app-auth-flow [steps]="emailSteps" [authRequestKey]="emailKey"/>
          }
          @default {
            <p-skeleton width="24rem" height="8rem" class="self-center"/>
          }
        }
      </section>
    </div>
  `,
})
export class ChangePasswordComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly twoFactorService = inject(TwoFactorService);
  private readonly notificationService = inject(NotificationService);
  private readonly authOtpStore = inject(AuthOtpStore);
  private readonly languageService = inject(LanguageService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly Step = PasswordChangeStep;
  protected readonly emailKey = AuthRequestKey.ChangePassword;
  protected readonly totpKey = AuthRequestKey.ChangePasswordTotp;

  /** Unknown until the two-factor status is loaded */
  protected readonly method = signal<PasswordChangeMethod | null>(null);
  protected readonly step = signal(PasswordChangeStep.Verify);

  private readonly formLayout = {hideImage: true, cssFormRaw: true};

  private readonly passwordStep: AuthFlowStep = {
    formConfig: {
      ...this.formLayout,
      hasPasswordFeedback: true,
      hasConfirmation: true,
      submitLabel: "auth.otp-flow.password.change.submit",
    },
    onSubmit: (form: FormGroup) => this.change(form),
  };

  /** Email code: request it, type it, choose the password */
  protected readonly emailSteps: AuthFlowStep[] = [
    {
      formConfig: {...this.formLayout, allowPristineSubmit: true, submitLabel: "auth.otp-flow.password.change.send-code"},
      onSubmit: () => this.generateOtp(this.emailKey),
    },
    {
      formConfig: {...this.formLayout, hasOtp: true, autoSubmitOtp: true, submitLabel: "auth.otp-flow.step.verification.submit"},
      onSubmit: (form: FormGroup) => this.verify(form, this.emailKey),
    },
    this.passwordStep,
  ];

  /** Authenticator code: type it, choose the password */
  protected readonly totpSteps: AuthFlowStep[] = [
    {
      formConfig: {
        ...this.formLayout,
        hasOtp: true,
        autoSubmitOtp: true,
        otpLabel: "auth.two-factor.code-label",
        submitLabel: "auth.otp-flow.step.verification.submit",
      },
      onSubmit: async (form: FormGroup) => {
        // No email is sent when two-factor authentication is enabled: this only opens the request.
        // Opening is rate limited (a few per day), so a mistyped code reuses the request already open.
        const open = this.authOtpStore.get(this.totpKey);
        if (!open?.identifier || AuthOtpStore.isRequestExpired(open)) {
          await this.generateOtp(this.totpKey);
        }
        await this.verify(form, this.totpKey);
      },
    },
    this.passwordStep,
  ];

  ngOnInit(): void {
    this.twoFactorService.getTwoFactorStatus().subscribe({
      next: (status) => this.useMethod(status.enabled ? 'totp' : 'email'),
      error: (e: Error) => handleErrors(e, this.notificationService),
    });
  }

  /** Picks the verification method and follows the flow progress for the stepper */
  useMethod(method: PasswordChangeMethod): void {
    const key = method === 'totp' ? this.totpKey : this.emailKey;
    const lastIndex = (method === 'totp' ? this.totpSteps : this.emailSteps).length - 1;
    // Drop a request started with the other method
    this.authOtpStore.reset(method === 'totp' ? this.emailKey : this.totpKey);
    this.authOtpStore.getAsObservable(key)?.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((request) => {
      this.step.set((request?.currentStepIndex ?? 0) >= lastIndex ? PasswordChangeStep.Password : PasswordChangeStep.Verify);
    });
    this.method.set(method);
  }

  async generateOtp(key: AuthRequestKey): Promise<void> {
    const request = await firstValueFrom(
      this.authService.generateChangePasswordOTP({}, this.languageService.language?.code)
    );

    if (request.method !== 'totp') {
      if (request.error === 'request-active') {
        this.notificationService.showToastWarn('auth.otp-flow.messages.request-active');
      } else {
        this.notificationService.showToastSuccess('auth.otp-flow.messages.send-success');
      }
    }

    this.authOtpStore.set(key, {
      ...this.authOtpStore.get(key),
      identifier: request.identifier,
      expiresAt: request.expires_at,
    });
  }

  async verify(userForm: FormGroup, key: AuthRequestKey): Promise<void> {
    // Validate the code & store the request ID for the next step
    const request = await firstValueFrom(
      this.authService.validateChangePasswordOTP({
        identifier: this.authOtpStore.get(key)?.identifier,
        otp: userForm.value.otp,
      })
    );

    this.authOtpStore.set(key, {
      ...this.authOtpStore.get(key)!,
      requestID: request.request_id,
      expiresAt: request.expires_at,
    });
  }

  async change(userForm: FormGroup): Promise<void> {
    const key = this.method() === 'totp' ? this.totpKey : this.emailKey;
    const request = this.authOtpStore.get(key);

    await firstValueFrom(
      this.authService.submitChangePassword({
        otp_request_id: request?.requestID,
        user_id: request?.identifier,
        password: userForm.get('password-feedback')?.value,
        confirmation: userForm.get('confirmation')?.value,
      })
    );

    this.router.navigate(['/profile/security']).then(() => {
      this.notificationService.showToastSuccess('auth.otp-flow.password.messages.change-success')
    })
  }
}
