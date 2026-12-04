import {Component, forwardRef, Input} from '@angular/core';
import {ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR} from "@angular/forms";
import {TranslatePipe} from "@ngx-translate/core";
import {Select} from "primeng/select";
import {AccountGroup, accountTypeLabel} from "@shared/utils/accounts";

/**
 * Account picker: select grouped by broker (broker logo in the group header).
 * Value: the selected account id (or null).
 */
@Component({
  selector: 'app-account-select',
  imports: [FormsModule, TranslatePipe, Select],
  templateUrl: './account-select.component.html',
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => AccountSelectComponent),
    multi: true,
  }],
})
export class AccountSelectComponent implements ControlValueAccessor {

  protected readonly accountTypeLabel = accountTypeLabel;

  @Input() groups: AccountGroup[] = [];
  @Input() inputId = 'account';
  @Input() placeholder = 'accounts.select.placeholder';
  @Input() loading = false;
  @Input() showClear = false;

  value: string | null = null;
  disabled = false;

  private onChange: (value: string | null) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  onModelChange(value: string | null) {
    this.value = value ?? null;
    this.onChange(this.value);
  }

  blur() {
    this.onTouched();
  }

  writeValue(value: string | null): void {
    this.value = value ?? null;
  }

  registerOnChange(fn: (value: string | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }
}
