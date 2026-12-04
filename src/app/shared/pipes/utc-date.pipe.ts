import {Pipe, PipeTransform} from '@angular/core';
import {TranslateService} from "@ngx-translate/core";
import {formatUtcDate} from "@shared/utils/date";

/**
 * Displays an API date (RFC 3339) in UTC, formatted for the current language, without day shift.
 * Impure so that it follows language changes.
 */
@Pipe({
  name: 'utcDate',
  standalone: true,
  pure: false,
})
export class UtcDatePipe implements PipeTransform {
  constructor(private translateService: TranslateService) {}

  transform(value: string | null | undefined, options?: Intl.DateTimeFormatOptions): string {
    return formatUtcDate(value, this.translateService.getCurrentLang() ?? 'en', options);
  }
}
