import {HttpInterceptorFn} from '@angular/common/http';
import {inject, PLATFORM_ID} from "@angular/core";
import {Router} from "@angular/router";
import {catchError, throwError} from "rxjs";
import {isPlatformBrowser, Location} from '@angular/common';
import {BASE_PATH} from "@core/api";
import {AuthService, SKIP_AUTH_REDIRECT} from "@core/services/auth.service";

/** Header required by the backend on cookie-authenticated, state-changing requests (CSRF protection). */
export const CSRF_HEADER_NAME = 'X-Requested-With';
export const CSRF_HEADER_VALUE = 'fihub';

/**
 * - Sends the HttpOnly auth cookie (`withCredentials`) and the CSRF header on requests to the API only.
 * - On a 401 from the API: clears the local session and redirects to the login page.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const basePath = inject(BASE_PATH, {optional: true});

  if (!isApiRequest(req.url, basePath)) {
    return next(req);
  }

  const router = inject(Router);
  const authService = inject(AuthService);
  const location = inject(Location);
  const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  const apiReq = req.clone({
    withCredentials: true,
    setHeaders: {[CSRF_HEADER_NAME]: CSRF_HEADER_VALUE},
  });

  return next(apiReq).pipe(
    catchError((error) => {
      if (error?.status === 401 && isBrowser && !req.context.get(SKIP_AUTH_REDIRECT)) {
        authService.clearSession();
        // Set the redirect url so that the user comes back after login
        authService.setRedirectUrl(location.path());
        router.navigate(['/auth']);
      }
      // Re-throw the error so that other error handlers can catch it
      return throwError(() => error);
    })
  );
};

/**
 * Whether the url targets the configured API (same origin and under the base path).
 */
export function isApiRequest(url: string, basePath: string | null | undefined): boolean {
  if (!basePath) {
    return false;
  }
  const base = basePath.replace(/\/+$/, '');
  return url === base || url.startsWith(base + '/');
}
