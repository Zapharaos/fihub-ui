import {isPlatformBrowser} from '@angular/common';
import {Component, inject, OnInit, PLATFORM_ID} from '@angular/core';
import {Router} from "@angular/router";
import {firstValueFrom} from "rxjs";
import {AuthService} from "@core/api";
import {FormGroup} from "@angular/forms";
import {NotificationService} from "@shared/services/notification.service";
import {AuthFlowComponent, AuthFlowStep} from "@shared/components/auth-flow/auth-flow.component";
import {AuthOtpStore, AuthRequestKey} from "@shared/stores/auth-otp.service";
import {LanguageService} from "@shared/services/language.service";

@Component({
    selector: 'app-register',
  imports: [
    AuthFlowComponent
  ],
    templateUrl: './register.component.html',
    styleUrl: './register.component.scss'
})
export class RegisterComponent implements OnInit {

  protected readonly authRequestKey: AuthRequestKey = AuthRequestKey.RegisterUser;
  steps: AuthFlowStep[] = [
    {
      formConfig: {
        hasEmail: true,
        submitLabel: "auth.otp-flow.step.init.submit",
        hasLoginLink: true,
      },
      onSubmit: (form: FormGroup) => this.initiate(form),
    },
    {
      formConfig: {
        hasOtp: true,
        submitLabel: "auth.otp-flow.step.verification.submit",
      },
      onSubmit: (form: FormGroup) => this.verify(form),
    },
    {
      formConfig: {
        hasNames: true,
        hasPasswordFeedback: true,
        hasConfirmation: true,
        checkboxLabel: "auth.register.agreement",
        submitLabel: "auth.register.submit",
      },
      onSubmit: (form: FormGroup) => this.register(form),
    }
  ];

  private readonly platformId = inject(PLATFORM_ID);

  constructor(
    private router: Router,
    private authService: AuthService,
    private notificationService: NotificationService,
    private authOtpStore: AuthOtpStore,
    private languageService: LanguageService,
  ) { }

  ngOnInit(): void {
    // Prerendering has no API to call
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    // Signups closed by the instance: back to the login page (the API refuses them anyway)
    this.authService.authConfig().subscribe(config => {
      if (!config.signup_enabled) {
        this.notificationService.showToastWarn('auth.register.disabled');
        this.router.navigate(['/auth']);
      }
    });
  }

  async initiate(userForm: FormGroup): Promise<void> {
    // Call the API to generate a user signup OTP
    const request = await firstValueFrom(
      this.authService.generateSignupOTP(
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
    // Call the API to validate the user signup OTP
    // & store the request ID for the next step
    const request = await firstValueFrom(
      this.authService.validateSignupOTP(
        {
          otp: userForm.value.otp,
          identifier: this.authOtpStore.get(this.authRequestKey)?.identifier,
        },
      )
    );

    // Success : store request data
    this.authOtpStore.set(this.authRequestKey, {
      ...this.authOtpStore.get(this.authRequestKey)!,
      requestID: request.request_id,
      expiresAt: request.expires_at,
    });
  }

  async register(userForm: FormGroup): Promise<void> {
    // Retrieving identifier and requestID from the store
    const request = this.authOtpStore.get(this.authRequestKey);

    // Call the API to finalize the request and register the user
    await firstValueFrom(
      this.authService.registerUser(
        {
          otp_request_id: request?.requestID,
          email: request?.identifier,
          first_name: userForm.get('first_name')?.value?.trim() || undefined,
          last_name: userForm.get('last_name')?.value?.trim() || undefined,
          password: userForm.get('password-feedback')?.value,
          confirmation: userForm.get('confirmation')?.value,
          checkbox: userForm.get('checkbox')?.value,
        }
      )
    )

    // Redirect to the auth page and show a success notification
    this.router.navigate(['/auth']).then(() => {
      this.notificationService.showToastSuccess('auth.messages.register-success', {email: request?.identifier})
    })
  }
}
