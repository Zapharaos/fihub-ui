import {DatePicker} from 'primeng/datepicker';
import {parseLooseDate, parseLooseTime} from '@shared/utils/date';

/**
 * Makes typing a date in every PrimeNG DatePicker reliable (PrimeNG 21 is very strict):
 *  - PrimeNG only parses input that follows a keydown (IE 11 workaround), so pasted / autofilled
 *    text was ignored and cleared on blur: the guard is removed;
 *  - a single date is also parsed leniently (any separator, no separator, 2-digit year, single digits),
 *    in the field order of the current pattern, before PrimeNG gives up and clears the field;
 *  - a time-only picker also accepts "1430", "14h30", "14.30" or "9" (hours only).
 * Applied once, globally, from app.config.ts.
 */
interface DatePickerInternals {
  isKeydown: boolean;
  parseValueFromString(text: string): Date | Date[] | null;
  isSingleSelection(): boolean;
  getDateFormat?(): string;
  dateFormat?: string;
  getTranslation(key: string): string;
  timeOnly?: boolean;
}

let applied = false;

export function patchDatePickerInput(): void {
  if (applied) {
    return;
  }
  applied = true;
  const proto = DatePicker.prototype as unknown as DatePickerInternals & {onUserInput(event: Event): void};

  const originalParse = proto.parseValueFromString;
  proto.parseValueFromString = function (this: DatePickerInternals, text: string) {
    try {
      return originalParse.call(this, text);
    } catch (error) {
      if (this.timeOnly) {
        const time = parseLooseTime(text);
        if (!time) {
          throw error;
        }
        return time;
      }
      if (!this.isSingleSelection()) {
        throw error;
      }
      const pattern = this.getDateFormat?.() ?? this.dateFormat ?? this.getTranslation('dateFormat');
      const date = parseLooseDate(text, pattern);
      if (!date) {
        throw error;
      }
      return date;
    }
  };

  const originalUserInput = proto.onUserInput;
  proto.onUserInput = function (this: DatePickerInternals, event: Event) {
    this.isKeydown = true;
    originalUserInput.call(this, event);
  };
}
