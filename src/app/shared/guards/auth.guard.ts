import {CanActivateFn, Router} from '@angular/router';
import {inject, PLATFORM_ID} from "@angular/core";
import {isPlatformBrowser} from "@angular/common";
import {map} from "rxjs";
import {AuthService} from "@core/services/auth.service";
import {NotificationService} from "@shared/services/notification.service";

/**
 * Public-only routes (login, register...): redirects authenticated users to the dashboard.
 * Server side: always allowed (public content, no API call).
 */
export const noAuthGuard: CanActivateFn = () => {
  if (!isPlatformBrowser(inject(PLATFORM_ID))) {
    return true;
  }

  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.ensureSession().pipe(
    map(authenticated => authenticated ? router.createUrlTree(['/dashboard']) : true)
  );
}

/**
 * Protected routes: the session is checked against the API (`GET /user/me`, cached in the AuthService).
 * Server side: the auth cookie is not available, so private content is never rendered (the browser
 * re-runs the guard after bootstrap and renders the page if the session is valid).
 */
export const authGuard: CanActivateFn = (_route, state) => {
  if (!isPlatformBrowser(inject(PLATFORM_ID))) {
    return false;
  }

  const authService = inject(AuthService);
  const notificationService = inject(NotificationService);
  const router = inject(Router);

  return authService.ensureSession().pipe(
    map(authenticated => {
      if (authenticated) {
        return true;
      }
      // Set the redirect url so that the user comes back after login
      authService.setRedirectUrl(state.url);
      notificationService.showToastError('auth.messages.not-authenticated');
      return router.createUrlTree(['/auth']);
    })
  );
};
