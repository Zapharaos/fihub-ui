import {Component, EventEmitter, Input, OnChanges, Output, SimpleChanges} from '@angular/core';
import {FormBuilder, FormGroup, ReactiveFormsModule, Validators} from "@angular/forms";
import {TranslatePipe} from "@ngx-translate/core";
import {finalize} from "rxjs";
import {Dialog} from "primeng/dialog";
import {Select} from "primeng/select";
import {InputText} from "primeng/inputtext";
import {Message} from "primeng/message";
import {Button} from "primeng/button";
import {ToggleSwitch} from "primeng/toggleswitch";
import {Divider} from "primeng/divider";
import {DatePicker} from "primeng/datepicker";
import {AccountsService, ModelsAccount, ModelsAccountInput, ModelsAccountType} from "@core/api";
import {AccountWithImage, BrokerWithImage} from "@shared/services/broker-image.service";
import {NotificationService} from "@shared/services/notification.service";
import {handleErrors, ResponseError} from "@shared/utils/errors";
import {COMMON_CURRENCIES, DEFAULT_CURRENCY, normalizeCurrency} from "@shared/utils/currency";
import {currencyValidator} from "@shared/validators/decimal";
import {
  ACCOUNT_EXTERNAL_REF_MAX_LENGTH,
  ACCOUNT_NAME_MAX_LENGTH,
  accountTypeLabel,
  accountTypeOptionGroups,
} from "@shared/utils/accounts";
import {toIsoDay, utcIsoToLocalDate} from "@shared/utils/date";
import {
  AccountCredentialsComponent
} from "@modules/dashboard/accounts/components/account-credentials/account-credentials.component";

/** Create / edit an account (dialog). The API keys section is only available on an existing account. */
@Component({
  selector: 'app-account-form-dialog',
  imports: [
    ReactiveFormsModule, TranslatePipe, Dialog, Select, InputText, Message, Button, ToggleSwitch, Divider, DatePicker,
    AccountCredentialsComponent,
  ],
  templateUrl: './account-form-dialog.component.html',
})
export class AccountFormDialogComponent implements OnChanges {

  protected readonly accountTypeGroups = accountTypeOptionGroups();
  protected readonly today = new Date();
  protected readonly accountTypeLabel = accountTypeLabel;
  protected readonly currencies = COMMON_CURRENCIES;
  protected readonly nameMaxLength = ACCOUNT_NAME_MAX_LENGTH;
  protected readonly externalRefMaxLength = ACCOUNT_EXTERNAL_REF_MAX_LENGTH;

  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  /** Account to edit, or null to create one. */
  @Input() account: AccountWithImage | null = null;
  @Input() brokers: BrokerWithImage[] = [];
  @Output() saved = new EventEmitter<ModelsAccount>();

  saving = false;
  readonly form: FormGroup;

  constructor(
    fb: FormBuilder,
    private accountsService: AccountsService,
    private notificationService: NotificationService,
  ) {
    this.form = fb.group({
      broker_id: [null as string | null, Validators.required],
      name: ['', [Validators.required, Validators.maxLength(ACCOUNT_NAME_MAX_LENGTH)]],
      type: [ModelsAccountType.AccountTypeBrokerage as ModelsAccountType, Validators.required],
      currency: [DEFAULT_CURRENCY, [Validators.required, currencyValidator()]],
      external_ref: ['', [Validators.maxLength(ACCOUNT_EXTERNAL_REF_MAX_LENGTH)]],
      opened_at: [null as Date | null],
      track_cash: [false],
      archived: [false],
    });
  }

  get isEdit(): boolean {
    return !!this.account?.id;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['account'] || (changes['visible'] && this.visible)) {
      this.patchForm();
    }
  }

  patchForm() {
    const account = this.account;
    this.form.reset({
      broker_id: account?.broker_id ?? account?.broker?.id ?? null,
      name: account?.name ?? '',
      type: account?.type ?? ModelsAccountType.AccountTypeBrokerage,
      currency: account?.currency ?? DEFAULT_CURRENCY,
      external_ref: account?.external_ref ?? '',
      opened_at: utcIsoToLocalDate(account?.opened_at),
      track_cash: account?.track_cash ?? false,
      archived: account?.archived ?? false,
    });
    // The broker of an existing account cannot be changed (PUT does not accept it)
    if (this.isEdit) {
      this.form.get('broker_id')?.disable();
    } else {
      this.form.get('broker_id')?.enable();
    }
  }

  buildInput(): ModelsAccountInput {
    const value = this.form.getRawValue();
    const input: ModelsAccountInput = {
      name: (value.name ?? '').trim(),
      type: value.type,
      currency: normalizeCurrency(value.currency) ?? DEFAULT_CURRENCY,
      external_ref: (value.external_ref ?? '').trim(),
      opened_at: value.opened_at ? toIsoDay(value.opened_at) : '',
      track_cash: !!value.track_cash,
    };
    if (this.isEdit) {
      input.archived = !!value.archived;
    } else {
      input.broker_id = value.broker_id;
    }
    return input;
  }

  submit() {
    if (this.form.invalid || this.saving) {
      this.form.markAllAsTouched();
      return;
    }
    const input = this.buildInput();
    const request$ = this.isEdit
      ? this.accountsService.updateAccount(this.account!.id!, input)
      : this.accountsService.createAccount(input);
    this.saving = true;
    request$.pipe(finalize(() => {
      this.saving = false;
    })).subscribe({
      next: (account: ModelsAccount) => {
        this.notificationService.showToastSuccess(
          this.isEdit ? 'accounts.messages.update-success' : 'accounts.messages.create-success', {name: account.name});
        this.saved.emit(account);
        this.close();
      },
      error: (error: ResponseError) => {
        if (error.status === 409) {
          this.form.get('name')?.setErrors({used: true});
          return;
        }
        handleErrors(error, this.notificationService, this.handleErrors400.bind(this));
      },
    });
  }

  handleErrors400(error: ResponseError) {
    const code = error.error?.message ?? error.message;
    switch (code) {
      case 'name-required':
      case 'name-invalid':
      case 'account-name-invalid':
        this.form.get('name')?.setErrors({invalid: true});
        break;
      case 'name-used':
      case 'account-name-used':
        this.form.get('name')?.setErrors({used: true});
        break;
      case 'type-invalid':
      case 'account-type-invalid':
        this.form.get('type')?.setErrors({invalid: true});
        break;
      case 'opened-at-invalid':
        this.form.get('opened_at')?.setErrors({invalid: true});
        break;
      case 'currency-invalid':
        this.form.get('currency')?.setErrors({currency: true});
        break;
      case 'external-ref-invalid':
        this.form.get('external_ref')?.setErrors({invalid: true});
        break;
      case 'broker-required':
      case 'broker-invalid':
        this.form.get('broker_id')?.setErrors({invalid: true});
        break;
      default:
        this.notificationService.showToastError('http.400.detail', undefined, 'http.400.summary');
    }
  }

  close() {
    this.visible = false;
    this.visibleChange.emit(false);
  }
}
