import {TestBed} from '@angular/core/testing';
import {PLATFORM_ID} from '@angular/core';
import {provideHttpClient, withInterceptors} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {provideRouter} from '@angular/router';
import {BASE_PATH} from '@core/api';
import {AuthService} from './auth.service';
import {authInterceptor} from '@core/interceptors/auth.interceptor';

const API = 'http://api.test';

function setup(platform: 'browser' | 'server' = 'browser') {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      {provide: BASE_PATH, useValue: API},
      {provide: PLATFORM_ID, useValue: platform},
    ],
  });
  return {
    service: TestBed.inject(AuthService),
    http: TestBed.inject(HttpTestingController),
  };
}

describe('AuthService', () => {
  afterEach(() => {
    localStorage.clear();
    TestBed.inject(HttpTestingController).verify();
  });

  it('removes the legacy JWT from localStorage', () => {
    localStorage.setItem('authToken', 'legacy');
    setup();
    expect(localStorage.getItem('authToken')).toBeNull();
  });

  it('loads the session from /user/me with credentials and caches it', () => {
    const {service, http} = setup();
    let result: boolean | undefined;
    service.ensureSession().subscribe(r => result = r);
    // concurrent call shares the same request
    service.ensureSession().subscribe();

    const me = http.expectOne(`${API}/api/v1/user/me`);
    expect(me.request.withCredentials).toBe(true);
    expect(me.request.headers.get('Authorization')).toBeNull();
    me.flush({ID: 'u1', email: 'a@b.c'});
    http.expectOne(`${API}/api/v1/security/role/user/u1`).flush([
      {name: 'admin', permissions: [{value: 'admin'}]},
    ]);

    expect(result).toBe(true);
    expect(service.isLoaded()).toBe(true);
    expect(service.isAuthenticated()).toBe(true);
    expect(service.currentUserHasPermission('admin')).toBe(true);

    // cached: no new request
    service.ensureSession().subscribe(r => expect(r).toBe(true));
    http.expectNone(`${API}/api/v1/user/me`);
  });

  it('resolves false on 401 without redirect side effects', () => {
    const {service, http} = setup();
    let result: boolean | undefined;
    service.ensureSession().subscribe(r => result = r);
    http.expectOne(`${API}/api/v1/user/me`).flush(null, {status: 401, statusText: 'Unauthorized'});
    expect(result).toBe(false);
    expect(service.isAuthenticated()).toBe(false);
    expect(service.redirectUrl).toBeUndefined();
  });

  it('never calls the API on the server', () => {
    const {service, http} = setup('server');
    let result: boolean | undefined;
    service.ensureSession().subscribe(r => result = r);
    http.expectNone(`${API}/api/v1/user/me`);
    expect(result).toBe(false);
  });

  it('logout calls /auth/logout and clears the state, even on error', () => {
    const {service, http} = setup();
    service.setCurrentUser({ID: 'u1'}, []);
    let done = false;
    service.logout().subscribe(() => done = true);
    const req = http.expectOne(`${API}/api/v1/auth/logout`);
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.headers.get('X-Requested-With')).toBe('fihub');
    req.flush(null, {status: 500, statusText: 'Error'});
    expect(done).toBe(true);
    expect(service.isAuthenticated()).toBe(false);
    expect(service.isLoaded()).toBe(true);
  });
});
