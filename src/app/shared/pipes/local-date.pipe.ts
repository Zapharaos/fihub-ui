import {Pipe, PipeTransform} from '@angular/core';
import {TranslateService} from "@ngx-translate/core";
import {formatUtcDate} from "@shared/utils/date";

/**
 * Displays an instant (RFC 3339) in the local time zone of the browser (e.g. a computation time), with the date
 * format of the user. Impure so that it follows language changes.
 */
@Pipe({
  name: 'localDate',
  standalone: true,
  pure: false,
})
export class LocalDatePipe implements PipeTransform {
  constructor(private translateService: TranslateService) {}

  transform(value: string | null | undefined, options: Intl.DateTimeFormatOptions = {dateStyle: 'medium', timeStyle: 'short'}): string {
    if (!value) {
      return '';
    }
    const d = new Date(value);
    if (isNaN(d.getTime())) {
      return '';
    }
    // Shift the instant so that its UTC fields hold the local wall clock, then format it as UTC
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString();
    return formatUtcDate(local, this.translateService.getCurrentLang() ?? 'en', options);
  }
}
