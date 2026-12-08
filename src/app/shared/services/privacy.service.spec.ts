import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {provideRouter} from '@angular/router';
import {TranslateService} from '@ngx-translate/core';
import {BASE_PATH} from '@core/api';
import {AuthService} from '@core/services/auth.service';
import {PrivacyService} from './privacy.service';
import {DecimalAmountPipe} from '@shared/pipes/decimal-amount.pipe';

const API = 'http://api.test';

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      {provide: BASE_PATH, useValue: API},
      {provide: TranslateService, useValue: {getCurrentLang: () => 'en'}},
    ],
  });
  return {
    auth: TestBed.inject(AuthService),
    privacy: TestBed.inject(PrivacyService),
    http: TestBed.inject(HttpTestingController),
  };
}

describe('PrivacyService', () => {
  it('is off without user, follows the user preference', () => {
    const {auth, privacy} = setup();
    expect(privacy.hideAmounts()).toBe(false);
    auth.currentUser = {email: 'a@b.c', hide_amounts: true};
    expect(privacy.hideAmounts()).toBe(true);
  });

  it('persists the preference and updates the current user', () => {
    const {auth, privacy, http} = setup();
    auth.currentUser = {email: 'a@b.c', hide_amounts: false};
    privacy.setHideAmounts(true).subscribe();
    const req = http.expectOne(`${API}/api/v1/user/me/preferences`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({hide_amounts: true});
    req.flush({email: 'a@b.c', hide_amounts: true});
    expect(privacy.hideAmounts()).toBe(true);
  });

  it('decimalAmount pipe masks amounts when privacy is on', () => {
    const {auth} = setup();
    const pipe = TestBed.runInInjectionContext(() => new DecimalAmountPipe(TestBed.inject(TranslateService)));
    auth.currentUser = {email: 'a@b.c', hide_amounts: false};
    expect(pipe.transform('1234.5', 'EUR')).not.toContain('*');
    auth.currentUser = {email: 'a@b.c', hide_amounts: true};
    expect(pipe.transform('1234.5', 'EUR')).toBe('******');
  });
});
