import {Component, OnInit} from '@angular/core';
import {
  TransactionsService,
  ModelsTransactionInput,
  ModelsTransactionType,
} from "@core/api";
import {
  AccountWithImage,
  BrokerImageService,
  TransactionWithImage,
} from "@shared/services/broker-image.service";
import {AccountGroup, groupAccountsByBroker} from "@shared/utils/accounts";
import {AccountSelectComponent} from "@shared/components/account-select/account-select.component";
import {NotificationService} from "@shared/services/notification.service";
import {FormBuilder, ReactiveFormsModule, Validators} from "@angular/forms";
import {FormService} from "@shared/services/form.service";
import {finalize} from "rxjs";
import {TranslatePipe} from "@ngx-translate/core";
import {Select} from "primeng/select";
import {Message} from "primeng/message";
import {DatePicker} from "primeng/datepicker";
import {Button} from "primeng/button";
import {InputText} from "primeng/inputtext";
import {Textarea} from "primeng/textarea";
import {Checkbox} from "primeng/checkbox";
import {ActivatedRoute, Router} from "@angular/router";
import {NavigationService} from "@shared/services/navigation.service";
import {TransactionStore} from "@modules/dashboard/transactions/stores/transaction.service";
import {handleErrors, ResponseError} from "@shared/utils/errors";
import {formatTime, timeToDate, toUtcIso, utcIsoToLocalDate, utcIsoToTime} from "@shared/utils/date";
import {divideDecimals, normalizeDecimal} from "@shared/utils/decimal";
import {COMMON_CURRENCIES, DEFAULT_CURRENCY, normalizeCurrency} from "@shared/utils/currency";
import {decimalValidator, currencyValidator} from "@shared/validators/decimal";
import {TRANSACTION_TYPES, transactionTypeLabel} from "@shared/utils/transaction-types";
import {AssetSelectComponent} from "@shared/components/asset-select/asset-select.component";

export const NOTES_MAX_LENGTH = 500;

@Component({
    selector: 'app-transactions-form-layout',
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    Select,
    Message,
    DatePicker,
    InputText,
    Textarea,
    Checkbox,
    Button,
    AssetSelectComponent,
    AccountSelectComponent,
  ],
    templateUrl: './form-layout.component.html',
    styleUrl: './form-layout.component.scss'
})
export class FormLayoutComponent implements OnInit {

  protected readonly transactionTypes = TRANSACTION_TYPES;
  protected readonly transactionTypeLabel = transactionTypeLabel;
  protected readonly currencies = COMMON_CURRENCIES;
  protected readonly notesMaxLength = NOTES_MAX_LENGTH;

  isCreateForm = true;
  loading = true;
  accounts: AccountWithImage[] = [];
  accountGroups: AccountGroup[] = [];
  transaction: TransactionWithImage | undefined;
  submitLabel = '';
  readonly today = new Date();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private notificationService: NotificationService,
    private fb: FormBuilder,
    protected formService: FormService,
    private transactionsService: TransactionsService,
    private transactionStore: TransactionStore,
    private brokerImageService: BrokerImageService,
    private navigation: NavigationService,
  ) {

    // Retrieve transaction ID
    const transactionID = this.route.snapshot.paramMap.get('id') ?? undefined;
    this.isCreateForm = transactionID === undefined;

    // Set form submit label
    if (this.isCreateForm) {
      this.submitLabel = 'transactions.form.label.submit-add';
    }
    else {
      this.submitLabel = 'transactions.form.label.submit-update';
    }

    // Init form
    this.formService.init(this.fb.group({
      account: [null as string | null, Validators.required],
      date: [null, Validators.required],
      time: [null as Date | null],
      transaction_type: [null, Validators.required],
      asset: [null],
      quantity: ['', [decimalValidator()]],
      price: ['', [decimalValidator()]],
      price_unit: ['', [decimalValidator()]],
      currency: [DEFAULT_CURRENCY, [Validators.required, currencyValidator()]],
      fee: ['0', [decimalValidator()]],
      fee_currency: ['', [currencyValidator()]],
      notes: ['', [Validators.maxLength(NOTES_MAX_LENGTH)]],
      exclude_from_balance: [false],
    }));
  }

  ngOnInit(): void {
    this.loadAccounts();
  }

  // Accounts

  loadAccounts() {
    this.loading = true;
    // Archived accounts are loaded too, so that an existing transaction keeps its account
    this.brokerImageService.getAccountsWithImages(true).pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: (accounts: AccountWithImage[]) => {
        this.accounts = accounts;
        this.accountGroups = groupAccountsByBroker(accounts);
        // Preselect the account given in the URL (e.g. from the accounts page)
        const accountId = this.route.snapshot.queryParamMap?.get('account_id');
        if (this.isCreateForm && accountId && accounts.some(a => a.id === accountId && !a.archived)) {
          this.formService.patchValue({account: accountId});
        }

        // Load transaction data if it's an update form
        if (!this.isCreateForm) {
          this.loadForm();
        }
      },
      error: (error: Error) => {
        handleErrors(error, this.notificationService);
        // Could not load accounts : nothing to do on this page
        this.router.navigate(['dashboard/transactions']);
      }
    })
  }

  // Form

  loadForm() {

    // Retrieve transaction data
    this.transaction = this.transactionStore.transaction;

    // If the transaction is already loaded
    if (this.transaction) {
      this.patchForm();
      return;
    }

    // If the transaction is not loaded, then retrieve it from the API
    const transactionID = this.route.snapshot.paramMap.get('id');
    this.brokerImageService.getTransactionWithImage(transactionID!).subscribe({
      next: (transaction: TransactionWithImage) => {
        this.transactionStore.transaction = transaction;
        this.transaction = transaction;
        this.patchForm();
      },
      error: (error) => {
        handleErrors(error, this.notificationService);
        // Could not retrieve the transaction : nothing to do on this page
        this.router.navigate(['/dashboard/transactions']);
      }
    })
  }

  patchForm() {
    const transaction = this.transaction;
    // An archived account is only listed when it is the account of the edited transaction
    const accountId = transaction?.account_id ?? transaction?.account?.id ?? null;
    this.accountGroups = groupAccountsByBroker(this.accounts.filter(a => !a.archived || a.id === accountId), true);

    // Update the form values according to the transaction data
    this.formService.patchValue({
      account: accountId,
      // The API date is midnight UTC of the day: show that same day in the date picker
      date: utcIsoToLocalDate(transaction?.date),
      time: timeToDate(utcIsoToTime(transaction?.date)),
      transaction_type: transaction?.transaction_type ?? null,
      asset: transaction?.asset ?? null,
      quantity: transaction?.quantity ?? '',
      price: transaction?.price ?? '',
      price_unit: transaction?.price_unit ?? '',
      currency: transaction?.currency ?? DEFAULT_CURRENCY,
      fee: transaction?.fee ?? '0',
      fee_currency: transaction?.fee_currency && transaction.fee_currency !== transaction.currency ? transaction.fee_currency : '',
      notes: transaction?.notes ?? '',
      exclude_from_balance: transaction?.exclude_from_balance ?? false,
    });
  }

  /** Unit price computed live from the total amount and the quantity (null until both are valid). */
  get computedUnitPrice(): string | null {
    const value = this.formService.getFormValue();
    return divideDecimals(value?.price, value?.quantity);
  }

  /** Currency shown next to the computed unit price. */
  get unitPriceCurrency(): string {
    return normalizeCurrency(this.formService.getFormValue()?.currency) ?? '';
  }

  /** Builds the API input from the form values (decimals stay strings). */
  buildInput(): ModelsTransactionInput {
    const value = this.formService.getFormValue();
    const currency = normalizeCurrency(value.currency) ?? DEFAULT_CURRENCY;
    const priceUnit = normalizeDecimal(value.price_unit);
    const notes = (value.notes ?? '').trim();
    return {
      account_id: value.account ?? undefined,
      asset_id: value.asset?.id,
      date: toUtcIso(value.date, formatTime(value.time)),
      transaction_type: value.transaction_type as ModelsTransactionType,
      quantity: normalizeDecimal(value.quantity) ?? undefined,
      price: normalizeDecimal(value.price) ?? undefined,
      price_unit: priceUnit ?? undefined,
      currency: currency,
      fee: normalizeDecimal(value.fee) ?? '0',
      fee_currency: normalizeCurrency(value.fee_currency) ?? currency,
      notes: notes || undefined,
      exclude_from_balance: !!value.exclude_from_balance,
    };
  }

  /** @param keepForm create only: stay on the form with the same values (to add several transactions) */
  submit(keepForm = false) {
    // Skip if form invalid
    if (this.formService.isInvalid()) {
      return;
    }

    const transaction = this.buildInput();

    // Call API
    if(!this.transaction) {
      this.createTransaction(transaction, keepForm);
    } else {
      this.updateTransaction(transaction);
    }
  }

  // Transaction

  createTransaction(transaction: ModelsTransactionInput, keepForm = false) {
    this.loading = true;
    this.transactionsService.createTransaction(transaction).pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: () => {
        if (keepForm) {
          // Same values kept: the user only changes what differs for the next transaction
          this.notificationService.showToastSuccess('transactions.messages.add-success');
          return;
        }
        // Back to where the user came from (list, account...), without stacking the form in the history
        this.navigation.back('/dashboard/transactions').then(() => {
          this.notificationService.showToastSuccess('transactions.messages.add-success');
        });
      },
      error: (error) => {
        handleErrors(error, this.notificationService, this.handleErrors400.bind(this));
      }
    })
  }

  updateTransaction(transaction: ModelsTransactionInput) {
    this.loading = true;
    if (this.transaction?.id) {
      this.transactionsService.updateTransaction(this.transaction.id, transaction).pipe(finalize(() => {
        this.loading = false;
      })).subscribe({
        next: () => {
          this.transactionStore.clearTransaction();

          // Success : navigate back to the transaction details page
          const id = this.transaction?.id;
          this.navigation.back(['/dashboard/transactions', id]).then(() => {
            this.notificationService.showToastSuccess('transactions.messages.update-success');
          });
        },
        error: (error) => {
          handleErrors(error, this.notificationService, this.handleErrors400.bind(this));
        }
      })
    }
  }

  // Errors

  handleErrors400(error: ResponseError) {
    const code = error.error?.message ?? error.message;
    switch (code) {
      case 'account-required':
        this.formService.setFieldErrors('account', ['submit-required']);
        break;
      case 'account-invalid':
      case 'broker-invalid':
        this.formService.setFieldErrors('account', ['submit-invalid']);
        break;
      case 'type-invalid':
        this.formService.setFieldErrors('transaction_type', ['submit-invalid']);
        break;
      case 'asset-required':
      case 'asset-invalid':
        this.formService.setFieldErrors('asset', ['submit-invalid']);
        break;
      case 'date-invalid':
        this.formService.setFieldErrors('date', ['submit-invalid']);
        break;
      case 'quantity-required':
      case 'quantity-invalid':
        this.formService.setFieldErrors('quantity', ['decimal']);
        break;
      case 'price-required':
      case 'price-invalid':
        this.formService.setFieldErrors('price', ['decimal']);
        break;
      case 'fee-required':
      case 'fee-invalid':
        this.formService.setFieldErrors('fee', ['decimal']);
        break;
      case 'currency-invalid':
        this.formService.setFieldErrors('currency', ['currency']);
        break;
      default:
        this.notificationService.showToastError('http.400.detail', undefined, 'http.400.summary')
        break;
    }
  }
}
