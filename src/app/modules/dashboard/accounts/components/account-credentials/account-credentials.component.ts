import {Component, Input, OnChanges, SimpleChanges} from '@angular/core';
import {FormBuilder, FormGroup, ReactiveFormsModule, Validators} from "@angular/forms";
import {TranslatePipe} from "@ngx-translate/core";
import {finalize} from "rxjs";
import {Button} from "primeng/button";
import {InputText} from "primeng/inputtext";
import {Message} from "primeng/message";
import {Skeleton} from "primeng/skeleton";
import {AccountsService, ModelsAccountCredentialsInput, ModelsAccountCredentialsStatus} from "@core/api";
import {NotificationService} from "@shared/services/notification.service";
import {ConfirmService} from "@shared/services/confirm.service";
import {handleErrors} from "@shared/utils/errors";
import {UtcDatePipe} from "@shared/pipes/utc-date.pipe";

/**
 * API keys of an account (write-only).
 * The secrets only live in this form while typing: they are never stored (no store, no localStorage),
 * never displayed back, and the form is reset as soon as they are sent.
 */
@Component({
  selector: 'app-account-credentials',
  imports: [ReactiveFormsModule, TranslatePipe, Button, InputText, Message, Skeleton, UtcDatePipe],
  templateUrl: './account-credentials.component.html',
})
export class AccountCredentialsComponent implements OnChanges {

  @Input({required: true}) accountId!: string;

  status: ModelsAccountCredentialsStatus | null = null;
  loading = false;
  saving = false;
  readonly form: FormGroup;

  constructor(
    fb: FormBuilder,
    private accountsService: AccountsService,
    private notificationService: NotificationService,
    private confirmService: ConfirmService,
  ) {
    this.form = fb.nonNullable.group({
      api_key: ['', [Validators.required, Validators.maxLength(512)]],
      api_secret: ['', [Validators.required, Validators.maxLength(512)]],
      passphrase: ['', [Validators.maxLength(512)]],
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['accountId']) {
      this.resetForm();
      this.loadStatus();
    }
  }

  loadStatus() {
    if (!this.accountId) {
      return;
    }
    this.loading = true;
    this.accountsService.getAccountCredentials(this.accountId).pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: status => this.status = status,
      error: (error) => {
        this.status = null;
        // 404 = no credentials yet
        if (error?.status !== 404) {
          handleErrors(error, this.notificationService);
        }
      },
    });
  }

  submit() {
    if (this.form.invalid || this.saving) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const input: ModelsAccountCredentialsInput = {
      kind: 'api_key',
      api_key: value.api_key.trim(),
      api_secret: value.api_secret.trim(),
      passphrase: value.passphrase.trim() || undefined,
    };
    // Reset right away: the secrets must not stay in the page once sent
    this.resetForm();
    this.saving = true;
    this.accountsService.setAccountCredentials(this.accountId, input).pipe(finalize(() => {
      this.saving = false;
    })).subscribe({
      next: status => {
        this.status = {kind: 'api_key', ...status, has_credentials: true};
        this.notificationService.showToastSuccess('accounts.credentials.messages.save-success');
      },
      error: (error) => handleErrors(error, this.notificationService,
        () => this.notificationService.showToastError('accounts.credentials.messages.save-invalid')),
    });
  }

  onDelete(event: Event) {
    this.confirmService.showDeleteConfirmation({
      event,
      message: 'accounts.credentials.messages.delete-confirmation',
      accept: () => this.delete(),
    });
  }

  delete() {
    this.saving = true;
    this.accountsService.deleteAccountCredentials(this.accountId).pipe(finalize(() => {
      this.saving = false;
    })).subscribe({
      next: () => {
        this.status = {has_credentials: false};
        this.notificationService.showToastSuccess('accounts.credentials.messages.delete-success');
      },
      error: (error) => handleErrors(error, this.notificationService),
    });
  }

  /** Masked hint: the backend returns "••••1234", a bare "1234" is masked too. */
  get maskedHint(): string {
    const hint = this.status?.hint ?? '';
    return !hint || hint.startsWith('•') ? hint : `••••${hint}`;
  }

  resetForm() {
    this.form.reset({api_key: '', api_secret: '', passphrase: ''});
  }
}
