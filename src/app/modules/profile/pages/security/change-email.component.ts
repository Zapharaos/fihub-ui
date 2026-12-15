import {NgTemplateOutlet} from '@angular/common';
import {Component, DestroyRef, inject, OnInit, signal, ViewChild} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {TranslatePipe} from '@ngx-translate/core';
import {FormGroup} from "@angular/forms";
import {Router} from "@angular/router";
import {firstValueFrom} from "rxjs";
import {Step, StepList, Stepper} from 'primeng/stepper';
import {Skeleton} from 'primeng/skeleton';
import {Button} from 'primeng/button';
import {AuthFlowComponent, AuthFlowHandledError, AuthFlowStep} from "@shared/components/auth-flow/auth-flow.component";
import {AuthFormFieldConfig} from "@shared/components/auth-form/auth-form.component";
import {AuthOtpStore, AuthRequestKey} from "@shared/stores/auth-otp.service";
import {TwoFactorService, UserService} from "@core/api";
import {AuthService} from "@core/services/auth.service";
import {NotificationService} from "@shared/services/notification.service";
import {LanguageService} from "@shared/services/language.service";
import {handleErrors, ResponseError} from "@shared/utils/errors";
import {SecurityPageHeaderComponent} from "./security-page-header.component";
import {PasswordChangeMethod} from "./change-password.component";

/** Displayed steps */
export enum EmailChangeStep {
  Verify = 1,
  NewAddress = 2,
  Confirm = 3,
}

/**
 * Change email page, opened from the Security tab:
 * 1. confirm it's the user (authenticator code when two-factor authentication is enabled, else an email code
 *    sent to the current address);
 * 2. type the new address, which receives a code;
 * 3. type that code: the email is replaced.
 */
@Component({
  selector: 'app-change-email',
  imports: [AuthFlowComponent, NgTemplateOutlet, TranslatePipe, Button, Stepper, StepList, Step, Skeleton, SecurityPageHeaderComponent],
  template: `
    <div class="flex flex-col gap-6">
      <app-security-page-header title="profile.security.email.page-title" description="profile.security.email.page-description"/>

      <section class="rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900/40 p-6 sm:p-8 flex flex-col gap-8">
        <p-stepper [value]="step()" [linear]="true" class="w-full max-w-[36rem] self-center">
          <p-step-list>
            <p-step [value]="Step.Verify">{{ 'profile.security.steps.verify' | translate }}</p-step>
            <p-step [value]="Step.NewAddress">{{ 'profile.security.email.steps.address' | translate }}</p-step>
            <p-step [value]="Step.Confirm">{{ 'profile.security.email.steps.confirm' | translate }}</p-step>
          </p-step-list>
        </p-stepper>

        @switch (method()) {
          @case ('totp') {
            <app-auth-flow [steps]="totpSteps" [authRequestKey]="totpKey">
              <ng-container *ngTemplateOutlet="hint"/>
            </app-auth-flow>
          }
          @case ('email') {
            <app-auth-flow [steps]="emailSteps" [authRequestKey]="emailKey">
              <ng-container *ngTemplateOutlet="hint"/>
            </app-auth-flow>
          }
          @default {
            <p-skeleton width="24rem" height="8rem" class="self-center"/>
          }
        }
      </section>
    </div>

    <ng-template #hint>
      @if (step() === Step.NewAddress) {
        <p class="text-sm text-surface-500 dark:text-surface-400 text-center max-w-[24rem] m-0">
          {{ 'profile.security.email.current' | translate: {email: currentEmail()} }}
        </p>
        @if (newEmail()) {
          <!-- Came back from step 3: the code already sent stays valid -->
          <p-button [link]="true" size="small" (onClick)="backToCode()" [label]="'profile.security.email.have-code' | translate: {email: newEmail()}"/>
        }
      } @else if (step() === Step.Confirm) {
        <div class="flex flex-col items-center gap-1 max-w-[24rem]">
          <p class="text-sm text-surface-500 dark:text-surface-400 text-center m-0">
            {{ 'profile.security.email.code-sent' | translate: {email: newEmail()} }}
          </p>
          <p-button [link]="true" size="small" (onClick)="changeAddress()" [label]="'profile.security.email.change-address' | translate"/>
        </div>
      }
    </ng-template>
  `,
})
export class ChangeEmailComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly userService = inject(UserService);
  private readonly authService = inject(AuthService);
  private readonly twoFactorService = inject(TwoFactorService);
  private readonly notificationService = inject(NotificationService);
  private readonly authOtpStore = inject(AuthOtpStore);
  private readonly languageService = inject(LanguageService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly Step = EmailChangeStep;
  @ViewChild(AuthFlowComponent) authFlow?: AuthFlowComponent;

  protected readonly emailKey = AuthRequestKey.ChangeEmail;
  protected readonly totpKey = AuthRequestKey.ChangeEmailTotp;

  /** Unknown until the two-factor status is loaded */
  protected readonly method = signal<PasswordChangeMethod | null>(null);
  protected readonly step = signal(EmailChangeStep.Verify);
  protected readonly newEmail = signal('');
  protected readonly currentEmail = signal(this.authService.currentUser?.email ?? '');

  private readonly formLayout: AuthFormFieldConfig = {hideImage: true, cssFormRaw: true};

  /** Steps 2 and 3, the same for both methods */
  private readonly addressSteps: AuthFlowStep[] = [
    {
      formConfig: {...this.formLayout, hasEmail: true, hasEmailControl: true, submitLabel: 'profile.security.email.send-code'},
      onSubmit: (form: FormGroup) => this.requestChange(form),
    },
    {
      formConfig: {
        ...this.formLayout,
        hasOtp: true,
        autoSubmitOtp: true,
        submitLabel: 'profile.security.email.submit',
      },
      onSubmit: (form: FormGroup) => this.confirmChange(form),
    },
  ];

  /** Email code to the current address: request it, type it */
  protected readonly emailSteps: AuthFlowStep[] = [
    {
      formConfig: {...this.formLayout, allowPristineSubmit: true, submitLabel: "auth.otp-flow.password.change.send-code"},
      onSubmit: () => this.generateOtp(this.emailKey),
    },
    {
      formConfig: {...this.formLayout, hasOtp: true, autoSubmitOtp: true, submitLabel: "auth.otp-flow.step.verification.submit"},
      onSubmit: (form: FormGroup) => this.verify(form, this.emailKey),
    },
    ...this.addressSteps,
  ];

  /** Authenticator code */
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
        // No email is sent: this only opens the request (rate limited, so a mistyped code reuses it)
        const open = this.authOtpStore.get(this.totpKey);
        if (!open?.identifier || AuthOtpStore.isRequestExpired(open)) {
          await this.generateOtp(this.totpKey);
        }
        await this.verify(form, this.totpKey);
      },
    },
    ...this.addressSteps,
  ];

  ngOnInit(): void {
    this.twoFactorService.getTwoFactorStatus().subscribe({
      next: (status) => this.useMethod(status.enabled ? 'totp' : 'email'),
      error: (e: Error) => handleErrors(e, this.notificationService),
    });
  }

  private key(): AuthRequestKey {
    return this.method() === 'totp' ? this.totpKey : this.emailKey;
  }

  /** Picks the verification method and follows the flow progress for the stepper */
  useMethod(method: PasswordChangeMethod): void {
    const key = method === 'totp' ? this.totpKey : this.emailKey;
    const count = (method === 'totp' ? this.totpSteps : this.emailSteps).length;
    this.authOtpStore.reset(method === 'totp' ? this.emailKey : this.totpKey);
    this.authOtpStore.getAsObservable(key)?.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((request) => {
      const index = request?.currentStepIndex ?? 0;
      this.newEmail.set(request?.newEmail ?? '');
      this.step.set(index >= count - 1 ? EmailChangeStep.Confirm : index === count - 2 ? EmailChangeStep.NewAddress : EmailChangeStep.Verify);
    });
    this.method.set(method);
  }

  /** Step 3 -> step 2: the identity check stays valid (15 minutes), a new code goes to the new address */
  protected changeAddress(): void {
    const steps = this.method() === 'totp' ? this.totpSteps : this.emailSteps;
    this.authFlow?.goToStep(steps.length - 2);
  }

  /** Step 2 -> step 3 when a code was already sent to the new address */
  protected backToCode(): void {
    const steps = this.method() === 'totp' ? this.totpSteps : this.emailSteps;
    this.authFlow?.goToStep(steps.length - 1);
  }

  /** Back to the identity check, dropping the pending change */
  protected startOver(): void {
    this.authFlow?.restart();
  }

  async generateOtp(key: AuthRequestKey): Promise<void> {
    const request = await firstValueFrom(this.userService.generateEmailChangeOTP({}, this.languageService.language?.code));
    if (request.method !== 'totp') {
      this.notificationService.showToastSuccess(request.error === 'request-active'
        ? 'auth.otp-flow.messages.request-active' : 'auth.otp-flow.messages.send-success');
    }
    this.authOtpStore.set(key, {
      ...this.authOtpStore.get(key),
      identifier: request.identifier,
      expiresAt: request.expires_at,
    });
  }

  async verify(form: FormGroup, key: AuthRequestKey): Promise<void> {
    const request = await firstValueFrom(this.userService.validateEmailChangeOTP({otp: form.value.otp}));
    this.authOtpStore.set(key, {
      ...this.authOtpStore.get(key)!,
      requestID: request.request_id,
      expiresAt: request.expires_at,
    });
  }

  async requestChange(form: FormGroup): Promise<void> {
    const key = this.key();
    const email = String(form.value.email ?? '').trim();
    let response;
    try {
      response = await firstValueFrom(this.userService.requestEmailChange(
        {request_id: this.authOtpStore.get(key)?.requestID, email},
        this.languageService.language?.code,
      ));
    } catch (error: unknown) {
      const e = error as ResponseError;
      if (e.status === 404 || e.error?.message === 'argument-invalid') {
        // The identity check expired (15 minutes): start again
        this.startOver();
        this.notificationService.showToastWarn('auth.two-factor.messages.reset-expired');
        throw new AuthFlowHandledError();
      }
      throw error;
    }
    this.authOtpStore.set(key, {
      ...this.authOtpStore.get(key)!,
      newEmail: email,
      expiresAt: response.expires_at,
    });
  }

  async confirmChange(form: FormGroup): Promise<void> {
    const user = await firstValueFrom(this.userService.confirmEmailChange({code: form.value.otp}));
    this.authService.currentUser = user;
    this.router.navigate(['/profile/security']).then(() => {
      this.notificationService.showToastSuccess('profile.security.email.messages.changed');
    });
  }
}
