import {Pipe, PipeTransform} from '@angular/core';
import {TranslateService} from '@ngx-translate/core';
import {formatPercent} from '@shared/utils/portfolio';

/**
 * Displays a percentage for the current language: `{{ p.weight | pct }}` for API values already in %,
 * `{{ s.twr | pct: 'ratio' }}` for fractions (TWR, XIRR). Shows `fallback` (default "—") when empty.
 */
@Pipe({name: 'pct', standalone: true, pure: false})
export class PercentValuePipe implements PipeTransform {
  constructor(private translateService: TranslateService) {}

  transform(value: string | number | null | undefined, source: 'percent' | 'ratio' = 'percent', digits = 2, fallback = '—'): string {
    return formatPercent(value, this.translateService.getCurrentLang() || 'en', source, digits) || fallback;
  }
}
