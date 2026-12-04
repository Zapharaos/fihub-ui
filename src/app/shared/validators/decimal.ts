import {AbstractControl, ValidatorFn} from "@angular/forms";
import {isDecimalPositive, normalizeDecimal} from "@shared/utils/decimal";
import {normalizeCurrency} from "@shared/utils/currency";
import {isValidIsin} from "@shared/utils/isin";

/**
 * Validates a decimal string input (up to 18 decimals).
 * Empty values are ignored (use Validators.required).
 * @param strictlyPositive when true, "0" is rejected
 */
export function decimalValidator(strictlyPositive = false): ValidatorFn {
  return (control: AbstractControl) => {
    const value = control.value;
    if (value === null || value === undefined || value === '') {
      return null;
    }
    const normalized = normalizeDecimal(value);
    if (normalized === null) {
      return {decimal: true};
    }
    if (strictlyPositive && !isDecimalPositive(normalized)) {
      return {positive: true};
    }
    return null;
  }
}

/** Validates a currency code (ISO 4217 or crypto ticker). Empty values are ignored. */
export function currencyValidator(): ValidatorFn {
  return (control: AbstractControl) => {
    const value = control.value;
    if (value === null || value === undefined || value === '') {
      return null;
    }
    return normalizeCurrency(value) === null ? {currency: true} : null;
  }
}

/** Validates an ISIN. Empty values are ignored. */
export function isinValidator(): ValidatorFn {
  return (control: AbstractControl) => {
    const value = control.value;
    if (value === null || value === undefined || value === '') {
      return null;
    }
    return isValidIsin(value) ? null : {isin: true};
  }
}
