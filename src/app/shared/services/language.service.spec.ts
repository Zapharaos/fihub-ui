import {TestBed} from '@angular/core/testing';
import {PLATFORM_ID} from '@angular/core';
import {TranslateService} from '@ngx-translate/core';
import {LanguageService} from './language.service';
import {LocalStorageKeys} from '@shared/models/local-storage';

describe('LanguageService', () => {
  let browserLang: string | undefined;
  const translate = {
    addLangs: jest.fn(),
    setFallbackLang: jest.fn(),
    use: jest.fn(),
    getBrowserLang: () => browserLang,
  };

  function init(): LanguageService {
    TestBed.configureTestingModule({
      providers: [
        {provide: TranslateService, useValue: translate},
        {provide: PLATFORM_ID, useValue: 'browser'},
      ],
    });
    const service = TestBed.inject(LanguageService);
    service.init();
    return service;
  }

  beforeEach(() => {
    localStorage.clear();
    browserLang = undefined;
    translate.use.mockClear();
  });

  it('uses a supported browser language', () => {
    browserLang = 'fr';
    expect(init().language?.code).toBe('fr');
  });

  it('falls back to English for an unsupported browser language', () => {
    browserLang = 'de';
    expect(init().language?.code).toBe('en');
  });

  it('falls back to English for a saved language that was removed', () => {
    localStorage.setItem(LocalStorageKeys.Language, 'es');
    expect(init().language?.code).toBe('en');
    expect(translate.use).toHaveBeenCalledWith('en');
  });
});
