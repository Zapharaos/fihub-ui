import {isPlatformBrowser} from '@angular/common';
import {Component, inject, OnInit, PLATFORM_ID, signal, ViewChild} from '@angular/core';
import {ActivatedRoute, Router} from "@angular/router";
import {AuthService as AuthApiService, ModelsAuthConfig, ModelsUser, ModelsUserWithPassword} from "@core/api";
import {apiUrl} from "@core/config/api-url";
import {finalize} from "rxjs";
import {FormGroup} from "@angular/forms";
import {NgTemplateOutlet} from "@angular/common";
import {TranslatePipe} from "@ngx-translate/core";
import {Button} from "primeng/button";
import {AuthFormComponent, AuthFormFieldConfig} from "@shared/components/auth-form/auth-form.component";
import {LoginService} from "@modules/auth/services/login.service";
import {AuthService} from "@core/services/auth.service";
import {NotificationService} from "@shared/services/notification.service";
import {ResponseError} from "@shared/utils/errors";

@Component({
    selector: 'app-login',
    imports: [
        AuthFormComponent,
        NgTemplateOutlet,
        TranslatePipe,
        Button,
    ],
    templateUrl: './login.component.html',
    styleUrl: './login.component.scss'
})
export class LoginComponent implements OnInit {

  authFormFieldConfig: AuthFormFieldConfig = {
    hasEmail: true,
    hasPassword: true,
    submitLabel: "auth.login.submit",
    hasRegisterLink: false, // shown once the API confirms that signups are open
    hasPasswordLink: true,
  };

  /** Second step: code from the authenticator app (submitted as soon as the 6 digits are typed) */
  protected readonly totpFieldConfig: AuthFormFieldConfig = {
    hasOtp: true,
    autoSubmitOtp: true,
    otpLabel: 'auth.two-factor.code-label',
    submitLabel: 'auth.two-factor.submit',
  };
  /** Second step: single use recovery code */
  protected readonly recoveryFieldConfig: AuthFormFieldConfig = {
    hasRecoveryCode: true,
    submitLabel: 'auth.two-factor.submit',
  };

  @ViewChild(AuthFormComponent) authFormComponent!: AuthFormComponent;

  /** Set when the password was accepted and two-factor authentication is enabled */
  protected readonly challengeToken = signal<string | null>(null);
  protected readonly useRecoveryCode = signal(false);
  private email = '';

  /** Public settings: single sign-on button and signup link */
  protected readonly authConfig = signal<ModelsAuthConfig | null>(null);

  private readonly platformId = inject(PLATFORM_ID);

  constructor(
    private route: ActivatedRoute,
    private authApiService: AuthApiService,
    private router: Router,
    private authService: AuthService,
    private loginService: LoginService,
    private notificationService: NotificationService
  ) { }

  ngOnInit(): void {
    // Prerendering has no API to call
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    // Failed single sign-on: the API sends the browser back here with the reason
    const ssoError = this.route.snapshot.queryParamMap.get('sso_error');
    if (ssoError) {
      this.notificationService.showToastError(`auth.sso.errors.${ssoError}`);
    }
    this.authApiService.authConfig().subscribe({
      next: (config) => {
        this.authConfig.set(config);
        this.authFormFieldConfig = {...this.authFormFieldConfig, hasRegisterLink: !!config.signup_enabled};
      },
      error: () => this.authConfig.set(null),
    });
  }

  /** Full page navigation: the API redirects to the identity provider, then back to the dashboard */
  protected loginWithSSO(): void {
    window.location.href = `${apiUrl()}/api/v1/auth/oidc/login`;
  }

  login(userForm: FormGroup) {

    this.authFormComponent.setLoading(true);

    // Retrieving user through Form
    const user: ModelsUserWithPassword = userForm.value;
    this.email = user.email ?? '';

    // Calling service to log the user in
    this.loginService.login(user).pipe(finalize(() => {
      // Call is over
      this.authFormComponent?.setLoading(false)
    })).subscribe({
      next: (result) => {
        if (result.challengeToken) {
          // Password accepted: ask for the second factor
          this.useRecoveryCode.set(false);
          this.challengeToken.set(result.challengeToken);
          return;
        }
        this.onLoggedIn(result.user!);
      },
      error: (error: Error) => {
        // An error has occurred
        this.authFormComponent.handleError(error)
      },
    })
  }

  protected verifyCode(form: FormGroup): void {
    const challenge = this.challengeToken();
    const code = String(this.useRecoveryCode() ? form.value.recovery_code : form.value.otp ?? '').trim();
    if (!challenge || !code) {
      return;
    }
    this.authFormComponent.setLoading(true);
    this.loginService.verifyTwoFactor(challenge, code).pipe(finalize(() => this.authFormComponent?.setLoading(false))).subscribe({
      next: (user) => this.onLoggedIn(user),
      error: (error: ResponseError) => {
        if (error.status === 401) {
          // Challenge expired (5 minutes or too many wrong codes): back to the password step
          this.cancelTwoFactor();
          this.notificationService.showToastWarn('auth.two-factor.messages.challenge-expired');
          return;
        }
        // Wrong code: flagged on the field by the form (two-factor-code-invalid)
        this.authFormComponent.handleError(error);
      },
    });
  }

  protected toggleRecoveryCode(): void {
    this.useRecoveryCode.update(v => !v);
  }

  protected cancelTwoFactor(): void {
    this.challengeToken.set(null);
  }

  private onLoggedIn(user: ModelsUser): void {
    // Success
    this.notificationService.showToastSuccess('auth.messages.login-success', {email: user.email ?? this.email})

    // If user was logged off, navigate back to his previous position
    if (this.authService.redirectUrl) {
      this.router.navigateByUrl(this.authService.redirectUrl).catch(() => {
        this.router.navigate(['/dashboard']);
      });
      this.authService.setRedirectUrl();
    } else {
      // Head to default logged-in URL
      this.router.navigate(['/dashboard']);
    }
  }
}
