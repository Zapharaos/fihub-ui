import {inject, Injectable, PLATFORM_ID} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';

import {LocalStorageKeys} from "@shared/models/local-storage";

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private isDarkTheme = false;
  private readonly localStorageKey = LocalStorageKeys.Theme;
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  init() {
    if (!this.isBrowser) {
      return;
    }
    // Trying to retrieve the theme from local storage
    const storedTheme = this.getTheme();
    if (storedTheme) {
      this.isDarkTheme = storedTheme === 'dark';
    }
    // Nothing in local storage : defaults to preferred color scheme
    else {
      this.isDarkTheme = window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    // Apply theme without saving
    this.applyTheme();
  }

  toggleTheme() {
    this.isDarkTheme = !this.isDarkTheme;
    this.applyTheme();
    this.saveTheme();
  }

  isLight(): boolean {
    return !this.isDarkTheme;
  }

  private getTheme(): string | undefined {
    return this.isBrowser ? (localStorage.getItem(this.localStorageKey) || undefined) : undefined;
  }

  private applyTheme(): void {
    if (!this.isBrowser) {
      return;
    }
    const element = document.querySelector('html');
    if (this.isDarkTheme) {
      element?.classList.add('p-dark');
    } else {
      element?.classList.remove('p-dark');
    }
  }

  private saveTheme(): void {
    if (this.isBrowser) {
      localStorage.setItem(this.localStorageKey, this.isDarkTheme ? 'dark' : 'light');
    }
  }
}
