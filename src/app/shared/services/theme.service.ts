import {inject, Injectable, PLATFORM_ID, signal} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';

import {LocalStorageKeys} from "@shared/models/local-storage";

export type ThemePreference = 'light' | 'dark' | 'system';

/**
 * Manages the light / dark / system theme by toggling the `dark` class on <html>
 * (drives both Tailwind and the PrimeNG dark selector). SSR-safe: no-op on the server.
 */
@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private readonly localStorageKey = LocalStorageKeys.Theme;
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private media?: MediaQueryList;

  private readonly _preference = signal<ThemePreference>('system');
  private readonly _isDark = signal(false);

  readonly preference = this._preference.asReadonly();
  readonly isDark = this._isDark.asReadonly();

  init(): void {
    if (!this.isBrowser) {
      return;
    }
    this._preference.set(this.read() ?? 'system');
    if (typeof window.matchMedia === 'function') {
      this.media = window.matchMedia('(prefers-color-scheme: dark)');
      this.media.addEventListener('change', () => {
        if (this._preference() === 'system') {
          this.apply();
        }
      });
    }
    this.apply();
  }

  set(preference: ThemePreference): void {
    this._preference.set(preference);
    if (this.isBrowser) {
      localStorage.setItem(this.localStorageKey, preference);
    }
    this.apply();
  }

  isLight(): boolean {
    return !this._isDark();
  }

  private apply(): void {
    if (!this.isBrowser) {
      return;
    }
    const pref = this._preference();
    const dark = pref === 'dark' || (pref === 'system' && (this.media?.matches ?? false));
    this._isDark.set(dark);
    document.documentElement.classList.toggle('dark', dark);
  }

  private read(): ThemePreference | null {
    const value = localStorage.getItem(this.localStorageKey);
    return value === 'light' || value === 'dark' || value === 'system' ? value : null;
  }
}
