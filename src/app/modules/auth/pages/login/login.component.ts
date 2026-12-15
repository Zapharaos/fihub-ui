import {Component, signal, ViewChild} from '@angular/core';
import {Router} from "@angular/router";
import {ModelsUser, ModelsUserWithPassword} from "@core/api";
import {finalize} from "rxjs";
import {FormGroup, FormsModule} from "@angular/forms";
import {TranslatePipe} from "@ngx-translate/core";
import {Button} from "primeng/button";
import {InputText} from "primeng/inputtext";
import {Message} from "primeng/message";
import {AuthFormComponent, AuthFormFieldConfig} from "@shared/components/auth-form/auth-form.component";
import {LoginService} from "@modules/auth/services/login.service";
import {AuthService} from "@core/services/auth.service";
import {NotificationService} from "@shared/services/notification.service";
import {handleErrors, ResponseError} from "@shared/utils/errors";

@Component({
    selector: 'app-login',
    imports: [
        AuthFormComponent,
        FormsModule,
        TranslatePipe,
        Button,
        InputText,
        Message,
    ],
    templateUrl: './login.component.html',
    styleUrl: './login.component.scss'
})
export class LoginComponent {

  authFormFieldConfig: AuthFormFieldConfig = {
    hasEmail: true,
    hasPassword: true,
    submitLabel: "auth.login.submit",
    hasRegisterLink: true,
    hasPasswordLink: true,
  };

  @ViewChild(AuthFormComponent) authFormComponent!: AuthFormComponent;

  /** Second step: set when the password was accepted and two-factor authentication is enabled */
  protected readonly challengeToken = signal<string | null>(null);
  protected readonly useRecoveryCode = signal(false);
  protected readonly verifying = signal(false);
  protected readonly codeError = signal<string | null>(null);
  protected code = '';
  private email = '';

  constructor(
    private router: Router,
    private authService: AuthService,
    private loginService: LoginService,
    private notificationService: NotificationService
  ) { }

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
          this.code = '';
          this.codeError.set(null);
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

  protected verifyCode(): void {
    const challenge = this.challengeToken();
    const code = this.code.trim();
    if (!challenge || !code || this.verifying()) {
      return;
    }
    this.verifying.set(true);
    this.codeError.set(null);
    this.loginService.verifyTwoFactor(challenge, code).pipe(finalize(() => this.verifying.set(false))).subscribe({
      next: (user) => this.onLoggedIn(user),
      error: (error: ResponseError) => {
        if (error.status === 401) {
          // Challenge expired (5 minutes or too many wrong codes): back to the password step
          this.cancelTwoFactor();
          this.notificationService.showToastWarn('auth.two-factor.messages.challenge-expired');
          return;
        }
        handleErrors(error, this.notificationService, () => {
          this.codeError.set('auth.two-factor.error.code-invalid');
          this.code = '';
        });
      },
    });
  }

  protected toggleRecoveryCode(): void {
    this.useRecoveryCode.update(v => !v);
    this.code = '';
    this.codeError.set(null);
  }

  protected cancelTwoFactor(): void {
    this.challengeToken.set(null);
    this.code = '';
    this.codeError.set(null);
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
