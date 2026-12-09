import {inject, Pipe, PipeTransform} from '@angular/core';
import {TranslateService} from "@ngx-translate/core";
import {formatDecimal} from "@shared/utils/decimal";
import {PrivacyService} from "@shared/services/privacy.service";

/** Decimals displayed for computed money amounts (values, P&L, totals). */
export const MONEY_DECIMALS = 2;

/**
 * Displays a computed money amount (portfolio values, P&L, tax totals) rounded to 2 decimals for display,
 * e.g. "3844.83972277" -> "3 844,84 €". Unit prices and quantities keep decimalAmount (full precision).
 */
@Pipe({
  name: 'money',
  standalone: true,
  pure: false,
})
export class MoneyPipe implements PipeTransform {
  private readonly privacy = inject(PrivacyService);
  constructor(private translateService: TranslateService) {}

  transform(value: string | null | undefined, currency?: string | null): string {
    if (this.privacy.hideAmounts()) {
      return this.privacy.mask;
    }
    return formatDecimal(value, this.translateService.getCurrentLang() ?? 'en', currency, undefined, MONEY_DECIMALS);
  }
}
