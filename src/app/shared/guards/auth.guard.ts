import {CanActivateFn, Router} from '@angular/router';
import {inject} from "@angular/core";
import {finalize, Observable} from "rxjs";
import {AuthService} from "@core/services/auth.service";
import {UserService} from "@core/api";
import {NotificationService} from "@shared/services/notification.service";
import {ResponseError} from "@shared/utils/errors";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const noAuthGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  // If there is a user or token, then redirect to the overview's guard
  // If not, then there is no way to retrieve any user's data so pass
  if (authService.isAuthenticated() || authService.hasValidToken()) {
    router.navigate(['/dashboard']);
    return false;
  }

  return true;
}

export const authGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  const userService = inject(UserService);
  const notificationService = inject(NotificationService);
  const router = inject(Router);

  if (!authService.isLoaded()) {
    const token = authService.getToken();
    if (!token) {
      return redirectToLogin(router, authService, notificationService, state.url);
    }
    if (!authService.hasValidToken()) {
      // Token expired: clean it up and ask the user to log in again
      authService.logout();
      authService.setRedirectUrl(state.url);
      router.navigate(['/auth']).then(() => {
        notificationService.showToastWarn('auth.messages.session-expired');
      });
      return false;
    }

    return new Observable<boolean>(subscriber => {
      userService.getUserSelf().pipe(
        finalize(() => {
          authService.setLoaded(true);
        })
      ).subscribe({
        next: user => {
          userService.listRolesWithPermissionsForUser(user.ID!).subscribe({
            next: roles => {
              authService.setCurrentUser(user, roles);
              subscriber.next(true);
              subscriber.complete();
            },
            error: (error: ResponseError) => {
              if (error.status === 401) {
                authService.logout();
                router.navigate(['/auth']).then(() => {
                  notificationService.showToastWarn('auth.messages.session-expired');
                })
              }
              subscriber.next(false);
              subscriber.complete();
            }
          });
        },
        error: (error: ResponseError) => {
          if (error.status === 401) {
            authService.logout();
            router.navigate(['/auth']).then(() => {
              notificationService.showToastWarn('auth.messages.session-expired');
            })
          }
          subscriber.next(false);
          subscriber.complete();
        }
      });
    });
  }

  if (!authService.isAuthenticated()) {
    return redirectToLogin(router, authService, notificationService, state.url);
  }

  return true;
};

function redirectToLogin(router: Router, authService: AuthService, notificationService: NotificationService, url: string): boolean {
  // Set the redirect url so that the auth-guard can redirect after login
  authService.setRedirectUrl(url);
  // Redirect to the login page
  router.navigate(['/auth']).then(() => {
    notificationService.showToastError('auth.messages.not-authenticated');
  });
  return false;
}
