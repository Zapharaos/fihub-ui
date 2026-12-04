import {TestBed} from '@angular/core/testing';
import {PLATFORM_ID} from '@angular/core';
import {ActivatedRouteSnapshot, provideRouter, RouterStateSnapshot, UrlTree} from '@angular/router';
import {firstValueFrom, isObservable, Observable, of} from 'rxjs';
import {AuthService} from '@core/services/auth.service';
import {NotificationService} from '@shared/services/notification.service';
import {authGuard, noAuthGuard} from './auth.guard';

type GuardResult = boolean | UrlTree;

describe('auth guards', () => {
  const authService = {ensureSession: jest.fn(), setRedirectUrl: jest.fn()};
  const notificationService = {showToastError: jest.fn()};
  const state = {url: '/dashboard/brokers'} as RouterStateSnapshot;
  const route = {} as ActivatedRouteSnapshot;

  function setup(platform: 'browser' | 'server' = 'browser') {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {provide: PLATFORM_ID, useValue: platform},
        {provide: AuthService, useValue: authService},
        {provide: NotificationService, useValue: notificationService},
      ],
    });
  }

  async function run(guard: typeof authGuard): Promise<GuardResult> {
    const result = TestBed.runInInjectionContext(() => guard(route, state));
    return isObservable(result) ? firstValueFrom(result as Observable<GuardResult>) : result as GuardResult;
  }

  describe('authGuard', () => {
    it('allows authenticated users', async () => {
      setup();
      authService.ensureSession.mockReturnValue(of(true));
      expect(await run(authGuard)).toBe(true);
    });

    it('redirects anonymous users to /auth and remembers the url', async () => {
      setup();
      authService.ensureSession.mockReturnValue(of(false));
      const result = await run(authGuard);
      expect(result instanceof UrlTree && result.toString()).toBe('/auth');
      expect(authService.setRedirectUrl).toHaveBeenCalledWith('/dashboard/brokers');
      expect(notificationService.showToastError).toHaveBeenCalled();
    });

    it('never renders private content on the server', async () => {
      setup('server');
      expect(await run(authGuard)).toBe(false);
      expect(authService.ensureSession).not.toHaveBeenCalled();
    });
  });

  describe('noAuthGuard', () => {
    it('redirects authenticated users to /dashboard', async () => {
      setup();
      authService.ensureSession.mockReturnValue(of(true));
      const result = await run(noAuthGuard);
      expect(result instanceof UrlTree && result.toString()).toBe('/dashboard');
    });

    it('allows anonymous users', async () => {
      setup();
      authService.ensureSession.mockReturnValue(of(false));
      expect(await run(noAuthGuard)).toBe(true);
    });

    it('allows on the server without API call', async () => {
      setup('server');
      expect(await run(noAuthGuard)).toBe(true);
      expect(authService.ensureSession).not.toHaveBeenCalled();
    });
  });
});
