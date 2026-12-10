import {effect, inject, Injectable, PLATFORM_ID, signal} from '@angular/core';
import {Observable, of, tap} from 'rxjs';
import {isPlatformBrowser} from '@angular/common';
import {PrimeNG} from 'primeng/config';
import {TranslateService} from '@ngx-translate/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';

import {LocalStorageKeys} from '@shared/models/local-storage';
import {ModelsUser, UserService} from '@core/api';
import {AuthService} from '@core/services/auth.service';
import {
  datePickerPattern,
  DateFormatPreference,
  isDateFormatPreference,
  setCurrentDateFormat,
} from '@shared/utils/date';

/**
 * Date display format chosen by the user. Saved in the user preferences (synced across devices)
 * and cached on this device so that it applies before the session is loaded.
 * Applies to every date shown through formatUtcDate / the utcDate pipe, and to the date pickers.
 * SSR-safe: the server always renders the language default.
 */
@Injectable({
  providedIn: 'root'
})
export class DateFormatService {
  private readonly localStorageKey = LocalStorageKeys.DateFormat;
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly primeng = inject(PrimeNG);
  private readonly auth = inject(AuthService);
  private readonly userService = inject(UserService);
  private readonly translate = inject(TranslateService);

  private readonly _preference = signal<DateFormatPreference>('auto');
  readonly preference = this._preference.asReadonly();

  constructor() {
    // In `auto` the picker pattern follows the language
    this.translate.onLangChange.pipe(takeUntilDestroyed()).subscribe(() => this.apply(this._preference()));
    // The account preference wins over the device cache once the session is known
    effect(() => {
      const format = this.auth.user()?.date_format;
      if (this.isBrowser && isDateFormatPreference(format) && format !== this._preference()) {
        localStorage.setItem(this.localStorageKey, format);
        this.apply(format);
      }
    });
  }

  init(): void {
    if (!this.isBrowser) {
      return;
    }
    const stored = localStorage.getItem(this.localStorageKey);
    this.apply(isDateFormatPreference(stored) ? stored : 'auto');
  }

  /** Applies the format right away and saves it in the user preferences when signed in. */
  set(preference: DateFormatPreference): Observable<ModelsUser | null> {
    if (this.isBrowser) {
      localStorage.setItem(this.localStorageKey, preference);
    }
    this.apply(preference);
    if (!this.auth.currentUser) {
      return of(null);
    }
    return this.userService.updateUserPreferences({date_format: preference}).pipe(
      tap(user => this.auth.currentUser = user),
    );
  }

  private apply(preference: DateFormatPreference): void {
    this._preference.set(preference);
    setCurrentDateFormat(preference);
    this.primeng.setTranslation({dateFormat: datePickerPattern(preference, this.translate.getCurrentLang() ?? 'en')});
  }
}
