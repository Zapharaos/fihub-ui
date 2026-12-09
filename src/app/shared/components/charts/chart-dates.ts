import {inject} from '@angular/core';
import {TranslateService} from '@ngx-translate/core';
import {DateGranularity, formatChartDate, guessGranularity, spansYears} from '@shared/utils/date';

/**
 * Localized date labels of a chart time axis (ticks, tooltips). Must be created in an injection context.
 * The language is read at each call so that the labels follow language changes.
 */
export class ChartDates {
  private readonly translate = inject(TranslateService);

  /** Tick label of a date of `dates`. */
  axis(value: string, dates: string[], granularity?: DateGranularity): string {
    const g = granularity ?? guessGranularity(dates);
    return formatChartDate(value, this.lang(), g, 'axis', g !== 'month' && spansYears(dates));
  }

  /** Full label (tooltip) of a date of `dates`. */
  full(value: string, dates: string[], granularity?: DateGranularity): string {
    const g = granularity ?? guessGranularity(dates);
    return formatChartDate(value, this.lang(), g, 'full', false, this.translate.instant('charts.week-of'));
  }

  private lang(): string {
    return this.translate.getCurrentLang() || 'en';
  }
}
