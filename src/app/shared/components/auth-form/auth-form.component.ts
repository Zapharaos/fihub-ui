import {Component, EventEmitter, Input, OnInit, Output} from '@angular/core';
import {Button} from "primeng/button";
import {CardModule} from "primeng/card";
import {InputTextModule} from "primeng/inputtext";
import {PasswordModule} from "primeng/password";
import { Message } from 'primeng/message';
import {PrimeTemplate} from "primeng/api";
import {
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import {Ripple} from "primeng/ripple";
import {RouterLink} from "@angular/router";
import {TranslatePipe, TranslateService} from "@ngx-translate/core";
import { NgClass } from "@angular/common";
import {DividerModule} from "primeng/divider";
import {CheckboxModule} from "primeng/checkbox";
import {ModelsUserInputCreate} from "@core/api";
import {IconField} from "primeng/iconfield";
import {InputIcon} from "primeng/inputicon";
import {passwordMatchValidator} from "@shared/validators/password-match";
import {FormService} from "@shared/services/form.service";
import { InputOtp } from 'primeng/inputotp';
import {NotificationService} from "@shared/services/notification.service";
import {handleErrors, ResponseError} from "@shared/utils/errors";

export interface AuthFormFieldConfig {
  hasNames?: boolean;
  hasEmail?: boolean;
  hasEmailControl?: boolean;
  hasPassword?: boolean;
  hasPasswordFeedback?: boolean;
  hasConfirmation?: boolean;
  hasOtp?: boolean;
  /** Label of the OTP field (default: "Verification code") */
  otpLabel?: string;
  /** Submit as soon as the 6 digits are typed */
  autoSubmitOtp?: boolean;
  /** Two-factor recovery code field ("xxxxx-xxxxx") */
  hasRecoveryCode?: boolean;
  /** Allow submitting an untouched form (e.g. a step made of the submit button only) */
  allowPristineSubmit?: boolean;
  checkboxLabel?: string;
  submitLabel?: string;
  hasLoginLink?: boolean,
  hasRegisterLink?: boolean,
  hasPasswordLink?: boolean,
  cssFormRaw?: boolean,
  hideImage?: boolean;
  hideActions?: boolean;
  hidePwdSuggestions?: boolean;
}

@Component({
    selector: 'app-auth-form',
  imports: [
    Button,
    CardModule,
    InputTextModule,
    PasswordModule,
    PrimeTemplate,
    ReactiveFormsModule,
    Ripple,
    RouterLink,
    TranslatePipe,
    FormsModule,
    DividerModule,
    CheckboxModule,
    Message,
    InputIcon,
    IconField,
    NgClass,
    InputOtp
],
    templateUrl: './auth-form.component.html',
    styleUrl: './auth-form.component.scss'
})
export class AuthFormComponent implements OnInit {
  @Input() title?: string | undefined;
  /** Optional text displayed under the title */
  @Input() description?: string | undefined;
  @Input() fieldConfig: AuthFormFieldConfig = {};
  @Output() formSubmit = new EventEmitter<FormGroup>();

  protected readonly logoPath = "assets/svg/logo-initial.svg";
  user: ModelsUserInputCreate = {};
  loading = false;
  messageError = "";
  otp = "";

  constructor(
    private translateService: TranslateService,
    private notificationService: NotificationService,
    protected formService: FormService
  ) {  }

  ngOnInit() {
    // Can't have default password field AND password field with feedback at the same time
    if (this.fieldConfig.hasPassword && this.fieldConfig.hasPasswordFeedback) {
      throw new Error("Can't have both fieldConfig.hasPassword and fieldConfig.hasPasswordFeedback set to true");
    }

    // Form controls depends on the @Input fields which have yet to be passed in the constructor
    this.initFormControls();
  }

  onSubmitWrapper() {
    // Skip if form invalid
    if (this.formService.isInvalid()) {
      return
    }
    // Emit submit event back to parent
    this.formSubmit.emit(this.formService.getForm());
  }

  /** Auto-submits the OTP once complete (fieldConfig.autoSubmitOtp) */
  onOtpChange(value: unknown) {
    if (this.fieldConfig.autoSubmitOtp && !this.loading && typeof value === 'string' && /^\d{6}$/.test(value)) {
      this.onSubmitWrapper();
    }
  }

  setLoading(loading: boolean) {
    this.loading = loading;
  }

  setConfig(fieldConfig: AuthFormFieldConfig) {
    this.fieldConfig = fieldConfig;
    this.initFormControls();
  }

  handleError(error: ResponseError) {

    // Clear messageError
    this.messageError = "";

    handleErrors(error, this.notificationService, this.handleError400.bind(this));
  }

  handleError400(error: ResponseError) {
    switch (error.error?.message) {

      // Login credentials - Invalid
      case 'login-invalid':
        this.messageError = this.translateService.instant('auth.form.error.login');
        break;

      // Email - Default
      case 'email-required':
      case 'email-invalid':
        this.formService.setFieldErrors('email', ['submit-required']);
        break;

      // Email - Used
      case 'email-used':
        this.formService.setFieldErrors('email', ['submit-used']);
        break;

      // Email - Same as the current one (email change)
      case 'email-unchanged':
        this.messageError = this.translateService.instant('auth.form.error.email-unchanged');
        break;

      // Email change - Cancelled after too many wrong codes, or expired
      case 'email-change-expired':
        this.messageError = this.translateService.instant('auth.form.error.email-change-expired');
        break;

      // Password - Default
      case 'password-required':
      case 'password-invalid':
        if (this.fieldConfig.hasPassword) {
          this.formService.setFieldErrors('password', ['submit-required']);
        } else if (this.fieldConfig.hasPasswordFeedback){
          this.formService.setFieldErrors('password-feedback', ['submit-required']);
        }
        break;

      // Confirmation - Default
      case 'confirmation-required':
      case 'confirmation-invalid':
        this.formService.setFieldErrors('confirmation', ['submit-required']);
        break;

      // Checkbox - Default
      case 'checkbox-invalid':
        this.formService.setFieldErrors('checkbox', ['submit-invalid']);
        break;

      // OTP / two-factor code - Invalid
      case 'otp-invalid':
      case 'two-factor-code-invalid':
        if (this.fieldConfig.hasRecoveryCode) {
          this.formService.setFieldErrors('recovery_code', ['submit-invalid']);
        } else {
          this.formService.patchValue({otp: ''});
          this.formService.setFieldErrors('otp', ['submit-invalid']);
        }
        break;

      // Generic error
      default:
        this.messageError = this.translateService.instant('http.400.detail');
    }
  }

  initFormControls() {
    // Clear form service from any previous use
    this.formService.clear();

    // First and last name (optional)
    if (this.fieldConfig.hasNames) {
      this.formService.addControl('first_name', this.user.first_name, Validators.maxLength(100));
      this.formService.addControl('last_name', this.user.last_name, Validators.maxLength(100));
    }

    // Email
    if (this.fieldConfig.hasEmail && this.fieldConfig.hasEmailControl) {
      // Checking email format for input
      this.formService.addControlPostEmail('email', this.user.email);
    } else if (this.fieldConfig.hasEmail) {
      this.formService.addControlRequired('email', this.user.email);
    }

    // Password
    if (this.fieldConfig.hasPassword) {
      this.formService.addControlRequired('password', this.user.password);
    }

    // Password Feedback
    if (this.fieldConfig.hasPasswordFeedback) {
      this.formService.addControlPostPassword('password-feedback', this.user.password);
    }

    // Confirmation
    if (this.fieldConfig.hasConfirmation) {
      this.formService.addControlRequired('confirmation', this.user.confirmation);

      // Validate that confirmation corresponds to the password
      this.formService.addFormValidators(passwordMatchValidator('password-feedback', 'confirmation'))
    }

    // Checkbox
    if (this.fieldConfig.checkboxLabel) {
      this.formService.addControlCheckbox('checkbox', this.user.checkbox);
    }

    // OTP
    if (this.fieldConfig.hasOtp) {
      this.formService.addControlOtp('otp', this.otp);
    }

    // Two-factor recovery code
    if (this.fieldConfig.hasRecoveryCode) {
      this.formService.addControl('recovery_code', '', [Validators.required, Validators.pattern(/^\s*[a-zA-Z0-9]{5}[\s-]?[a-zA-Z0-9]{5}\s*$/)]);
    }
  }

  patchUserFormServiceValue(user: ModelsUserInputCreate) {
    this.user = {...user};
    this.formService.patchValue(user);
  }

}
