import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import {isPlatformBrowser} from '@angular/common';

import {TranslateService} from "@ngx-translate/core";
import languages from '../../../assets/config/languages.json';
import {LocalStorageKeys} from "@shared/models/local-storage";

interface Language {
  name: string,
  code: string
}

@Injectable({
  providedIn: 'root'
})
export class LanguageService {
  private readonly localStorageKey = LocalStorageKeys.Language;
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private defaultLanguage = 'en';
  languages: Language[] = [];
  language: Language | undefined;

  constructor(
    private translateService: TranslateService,
  ) {
    // Load the languages from the JSON file
    this.languages = languages;

    // Retrieve the language codes
    const languageCodes = this.languages.map(l => l.code);

    // Setup translate service
    this.translateService.addLangs(languageCodes);
    this.translateService.setFallbackLang(this.defaultLanguage);
  }

  init() {
    // Trying to retrieve the language from local storage
    const code = this.getLanguage();

    // Nothing in local storage : defaults to preferred language
    if (!code) {
      const languageCode = this.translateService.getBrowserLang() || this.defaultLanguage;
      this.language = this.languages.find(language => language.code === languageCode);
    } else {
      this.language = this.findLanguage(code);
    }

    // Apply language without saving
    this.applyLanguage();
  }

  setLanguage(language: Language): void {
    // Check if the language is supported
    if (!this.findLanguage(language.code)) {
      console.error('Language not supported', language.code);
      return;
    }

    // Save the language
    this.language = language;
    if (this.isBrowser) {
      localStorage.setItem(this.localStorageKey, language.code);
    }
    this.applyLanguage();
  }

  private findLanguage(languageCode: string): Language | undefined {
    return this.languages.find(language => language.code === languageCode);
  }

  private getLanguage(): string | undefined {
    return this.isBrowser ? (localStorage.getItem(this.localStorageKey) || undefined) : undefined;
  }

  private applyLanguage() {
    this.translateService.use(this.language!.code);
    // Move the selected language to the top of the list
    this.languages = [this.language!, ...languages.filter(lang => lang.code !== this.language!.code)];
  }
}
