import {Pipe, PipeTransform} from '@angular/core';
import {TranslateService} from "@ngx-translate/core";
import {formatDecimal} from "@shared/utils/decimal";

/**
 * Displays an API decimal string formatted for the current language, optionally with its currency.
 * The value is never converted to a float. Impure so that it follows language changes.
 */
@Pipe({
  name: 'decimalAmount',
  standalone: true,
  pure: false,
})
export class DecimalAmountPipe implements PipeTransform {
  constructor(private translateService: TranslateService) {}

  /** @param maxSignificant limits the displayed decimals (rounded for display only, see displayScale) */
  transform(value: string | null | undefined, currency?: string | null, maxSignificant?: number): string {
    return formatDecimal(value, this.translateService.getCurrentLang() ?? 'en', currency, maxSignificant);
  }
}
