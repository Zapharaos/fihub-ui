import {TestBed} from '@angular/core/testing';
import {PLATFORM_ID} from '@angular/core';
import {HttpClient, provideHttpClient, withInterceptors} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {provideRouter, Router} from '@angular/router';
import {BASE_PATH} from '@core/api';
import {AuthService} from '@core/services/auth.service';
import {authInterceptor, isApiRequest} from './auth.interceptor';

const API = 'http://api.test';

describe('authInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let router: Router;
  let authService: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        {provide: BASE_PATH, useValue: API},
        {provide: PLATFORM_ID, useValue: 'browser'},
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    authService = TestBed.inject(AuthService);
    jest.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => ctrl.verify());

  it('adds credentials and the CSRF header on API requests', () => {
    http.post(`${API}/api/v1/brokers`, {}).subscribe();
    const req = ctrl.expectOne(`${API}/api/v1/brokers`);
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.headers.get('X-Requested-With')).toBe('fihub');
    req.flush({});
  });

  it('leaves other requests untouched', () => {
    http.get('./assets/i18n/en.json').subscribe();
    http.get('http://api.test.evil.com/x').subscribe();
    const assets = ctrl.expectOne('./assets/i18n/en.json');
    const evil = ctrl.expectOne('http://api.test.evil.com/x');
    for (const req of [assets, evil]) {
      expect(req.request.withCredentials).toBe(false);
      expect(req.request.headers.has('X-Requested-With')).toBe(false);
      req.flush({});
    }
  });

  it('clears the session and redirects to /auth on 401', () => {
    authService.setCurrentUser({ID: 'u1'}, []);
    http.get(`${API}/api/v1/brokers`).subscribe({error: () => undefined});
    ctrl.expectOne(`${API}/api/v1/brokers`).flush(null, {status: 401, statusText: 'Unauthorized'});
    expect(authService.isAuthenticated()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/auth']);
  });

  it('isApiRequest matches only the base path', () => {
    expect(isApiRequest(`${API}/api/v1/user/me`, API)).toBe(true);
    expect(isApiRequest(`${API}/api/v1/user/me`, `${API}/`)).toBe(true);
    expect(isApiRequest('http://api.test.evil.com', API)).toBe(false);
    expect(isApiRequest(`${API}/x`, undefined)).toBe(false);
  });
});
