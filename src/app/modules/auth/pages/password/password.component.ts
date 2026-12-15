import {Component, DestroyRef, inject, OnInit, signal, ViewChild} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {TranslatePipe} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {AuthFormFieldConfig} from "@shared/components/auth-form/auth-form.component";
import {ResponseError} from "@shared/utils/errors";
import {Router} from "@angular/router";
import {AuthService} from "@core/api";
import {NotificationService} from "@shared/services/notification.service";
import {FormGroup} from "@angular/forms";
import {AuthOtpStore, AuthRequestKey} from "@shared/stores/auth-otp.service";
import {LanguageService} from "@shared/services/language.service";
import {AuthFlowComponent, AuthFlowHandledError, AuthFlowStep} from "@shared/components/auth-flow/auth-flow.component";
import {firstValueFrom} from "rxjs";
import {HttpContext} from "@angular/common/http";
import {SKIP_AUTH_REDIRECT} from "@core/services/auth.service";

@Component({
  selector: 'app-password',
  imports: [
    AuthFlowComponent,
    Button,
    TranslatePipe,
  ],
  templateUrl: './password.component.html',
  styleUrl: './password.component.scss'
})
export class PasswordComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild(AuthFlowComponent) authFlow!: AuthFlowComponent;

  /** Index of the second factor step (two-factor authentication enabled only) */
  protected readonly twoFactorStepIndex = 2;
  protected readonly currentStep = signal(0);
  protected readonly useRecoveryCode = signal(false);

  private readonly totpConfig: AuthFormFieldConfig = {
    hasOtp: true,
    autoSubmitOtp: true,
    otpLabel: "auth.two-factor.code-label",
    submitLabel: "auth.two-factor.submit",
  };
  private readonly recoveryConfig: AuthFormFieldConfig = {
    hasRecoveryCode: true,
    submitLabel: "auth.two-factor.submit",
  };

  protected readonly authRequestKey: AuthRequestKey = AuthRequestKey.ResetPassword;
  steps: AuthFlowStep[] = [
    {
      formConfig: {
        hasEmail: true,
        submitLabel: "auth.otp-flow.step.init.submit",
        hasLoginLink: true,
      },
      onSubmit: (form: FormGroup) => this.forgot(form),
    },
    {
      formConfig: {
        hasOtp: true,
        submitLabel: "auth.otp-flow.step.verification.submit",
      },
      onSubmit: (form: FormGroup) => this.verify(form),
    },
    {
      // The email code alone is not enough when two-factor authentication is enabled
      formConfig: this.totpConfig,
      onSubmit: (form: FormGroup) => this.verifyTwoFactor(form),
      skip: () => !this.authOtpStore.get(this.authRequestKey)?.twoFactorRequired,
    },
    {
      formConfig: {
        hasPasswordFeedback: true,
        hasConfirmation: true,
        submitLabel: "auth.otp-flow.password.reset.submit",
      },
      onSubmit: (form: FormGroup) => this.reset(form),
    }
  ];

  constructor(
    private router: Router,
    private authService: AuthService,
    private notificationService: NotificationService,
    private authOtpStore: AuthOtpStore,
    private languageService: LanguageService,
  ) {
  }

  ngOnInit(): void {
    this.authOtpStore.getAsObservable(this.authRequestKey)?.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((request) => {
      this.currentStep.set(request?.currentStepIndex ?? 0);
    });
  }

  /** Flow restarted: back to the authenticator code mode */
  protected onRestarted(): void {
    this.useRecoveryCode.set(false);
    this.steps[this.twoFactorStepIndex].formConfig = this.totpConfig;
  }

  /** Second factor step: authenticator code, or a recovery code for a user who lost their phone */
  protected toggleRecoveryCode(): void {
    this.useRecoveryCode.update(v => !v);
    this.steps[this.twoFactorStepIndex].formConfig = this.useRecoveryCode() ? this.recoveryConfig : this.totpConfig;
    this.authFlow.refreshStep();
  }

  async forgot(userForm: FormGroup): Promise<void> {
    // Call the API to generate a forgotten password OTP
    const request = await firstValueFrom(
      this.authService.generateForgottenPasswordOTP(
        {
          email: userForm.value.email,
        },
        this.languageService.language?.code
      )
    )

    // Show a notification based on the request status
    if (request.error === 'request-active') {
      this.notificationService.showToastWarn('auth.otp-flow.messages.request-active');
    } else {
      this.notificationService.showToastSuccess('auth.otp-flow.messages.send-success');
    }

    // Update the authOtpStore with the request data
    this.authOtpStore.set(this.authRequestKey, {
      identifier: request.identifier,
      expiresAt: request.expires_at,
    })
  }

  async verify(userForm: FormGroup): Promise<void> {
    // Call the API to validate the forgotten password OTP
    // & store the request ID for the next step
    const request = await firstValueFrom(
      this.authService.validateForgottenPasswordOTP(
        {
          otp: userForm.value.otp,
          identifier: this.authOtpStore.get(this.authRequestKey)?.identifier,
        },
      )
    );

    // Success : store request data (pending until the second factor when two-factor authentication is enabled)
    this.authOtpStore.set(this.authRequestKey, {
      ...this.authOtpStore.get(this.authRequestKey)!,
      requestID: request.request_id,
      expiresAt: request.expires_at,
      twoFactorRequired: request.two_factor_required ?? false,
    });
  }

  async verifyTwoFactor(userForm: FormGroup): Promise<void> {
    const pending = this.authOtpStore.get(this.authRequestKey);
    const code = String((this.useRecoveryCode() ? userForm.value.recovery_code : userForm.value.otp) ?? '').trim();

    try {
      const request = await firstValueFrom(
        this.authService.verifyPasswordResetTwoFactor({
          user_id: pending?.identifier,
          request_id: pending?.requestID,
          code,
        }, 'body', false, {context: new HttpContext().set(SKIP_AUTH_REDIRECT, true)})
      );
      // The final request allowing the reset
      this.authOtpStore.set(this.authRequestKey, {
        ...pending,
        requestID: request.request_id,
        expiresAt: request.expires_at,
        twoFactorRequired: false,
      });
    } catch (error: unknown) {
      if ((error as ResponseError).status === 401) {
        // Pending request expired (15 minutes or too many wrong codes): start again
        this.authFlow.restart();
        this.notificationService.showToastWarn('auth.two-factor.messages.reset-expired');
        throw new AuthFlowHandledError();
      }
      throw error;
    }
  }

  async reset(userForm: FormGroup): Promise<void> {
    // Retrieving identifier and requestID from the store
    const request = this.authOtpStore.get(this.authRequestKey);

    // Call the API to finalize the request and set the new password
    await firstValueFrom(
      this.authService.resetForgottenPassword(
        {
          otp_request_id: request?.requestID,
          user_id: request?.identifier,
          password: userForm.get('password-feedback')?.value,
          confirmation: userForm.get('confirmation')?.value,
        }
      )
    )

    // Redirect to the auth page and show a success notification
    this.router.navigate(['/auth']).then(() => {
      this.notificationService.showToastSuccess('auth.otp-flow.password.messages.reset-success')
    })
  }
}
