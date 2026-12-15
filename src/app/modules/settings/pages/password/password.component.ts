import {Component, signal} from '@angular/core';
import {TranslatePipe} from '@ngx-translate/core';
import {AuthFlowComponent, AuthFlowStep} from "@shared/components/auth-flow/auth-flow.component";
import {FormGroup} from "@angular/forms";
import {AuthOtpStore, AuthRequestKey} from "@shared/stores/auth-otp.service";
import {firstValueFrom} from "rxjs";
import {Router} from "@angular/router";
import {AuthService, ModelsTwoFactorStatus} from "@core/api";
import {NotificationService} from "@shared/services/notification.service";
import {LanguageService} from "@shared/services/language.service";
import {TwoFactorComponent} from "@modules/profile/components/two-factor/two-factor.component";

/** Where the verification code of the password change comes from */
export type PasswordChangeMethod = 'email' | 'totp';

/**
 * Security tab: two-factor authentication settings and password change.
 * Nothing is sent when the page opens:
 * - two-factor authentication enabled: the code is typed from the authenticator app (no email at all);
 * - otherwise: the user asks for the email code first.
 */
@Component({
  selector: 'app-password',
    imports: [
        AuthFlowComponent,
        TranslatePipe,
        TwoFactorComponent,
    ],
  templateUrl: './password.component.html',
  styleUrl: './password.component.scss'
})
export class PasswordComponent {

  /** Unknown until the two-factor status is loaded */
  protected readonly method = signal<PasswordChangeMethod | null>(null);

  private readonly passwordStep: AuthFlowStep = {
    formConfig: {
      hasPasswordFeedback: true,
      hasConfirmation: true,
      hideImage: true,
      cssFormRaw: true,
      submitLabel: "auth.otp-flow.password.change.submit",
    },
    onSubmit: (form: FormGroup) => this.change(form),
  };

  /** Email code: request it, type it, choose the password */
  protected readonly emailSteps: AuthFlowStep[] = [
    {
      formConfig: {
        hideImage: true,
        cssFormRaw: true,
        allowPristineSubmit: true,
        submitLabel: "auth.otp-flow.password.change.send-code",
      },
      onSubmit: () => this.generateOtp(),
    },
    {
      formConfig: {
        hideImage: true,
        cssFormRaw: true,
        hasOtp: true,
        autoSubmitOtp: true,
        submitLabel: "auth.otp-flow.step.verification.submit",
      },
      onSubmit: (form: FormGroup) => this.verify(form, this.emailKey),
    },
    this.passwordStep,
  ];

  /** Authenticator code: type it, choose the password */
  protected readonly totpSteps: AuthFlowStep[] = [
    {
      formConfig: {
        hideImage: true,
        cssFormRaw: true,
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

  protected readonly emailKey = AuthRequestKey.ChangePassword;
  protected readonly totpKey = AuthRequestKey.ChangePasswordTotp;

  constructor(
    private router: Router,
    private authService: AuthService,
    private notificationService: NotificationService,
    private authOtpStore: AuthOtpStore,
    private languageService: LanguageService,
  ) {
  }

  /** Follows the two-factor section: loaded, enabled or disabled */
  onTwoFactorStatus(status: ModelsTwoFactorStatus): void {
    const method: PasswordChangeMethod = status.enabled ? 'totp' : 'email';
    if (method !== this.method()) {
      // Drop a request started with the other method
      this.authOtpStore.reset(method === 'totp' ? this.emailKey : this.totpKey);
      this.method.set(method);
    }
  }

  async generateOtp(key: AuthRequestKey = this.emailKey): Promise<void> {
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

    // Finalize the request and set the new password
    await firstValueFrom(
      this.authService.submitChangePassword({
        otp_request_id: request?.requestID,
        user_id: request?.identifier,
        password: userForm.get('password-feedback')?.value,
        confirmation: userForm.get('confirmation')?.value,
      })
    );

    this.router.navigate(['/profile/account']).then(() => {
      this.notificationService.showToastSuccess('auth.otp-flow.password.messages.change-success')
    })
  }
}
