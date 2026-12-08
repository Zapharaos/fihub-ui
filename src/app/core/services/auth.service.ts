import {inject, Injectable, PLATFORM_ID, signal} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';
import {HttpContext, HttpContextToken} from "@angular/common/http";
import {AuthService as AuthApiService, ModelsUser, ModelsRoleWithPermissions, UserService} from "@core/api";
import {hasPermissions} from "@shared/utils/permissions";
import {BehaviorSubject, catchError, finalize, map, Observable, of, shareReplay, switchMap, tap} from "rxjs";

/**
 * When set on a request, a 401 response does not trigger the global "session expired" redirect.
 * Used by the session probe (`GET /user/me`), which is expected to fail for anonymous visitors.
 */
export const SKIP_AUTH_REDIRECT = new HttpContextToken<boolean>(() => false);

/** Former localStorage key of the JWT (now stored by the backend in an HttpOnly cookie). */
const LEGACY_TOKEN_STORAGE_KEY = 'authToken';

/**
 * Holds the authentication state of the current user.
 *
 * The JWT lives in an HttpOnly cookie set by the backend: it is never readable nor stored by the UI.
 * The "logged in" state is derived from `GET /api/v1/user/me` (cached here).
 */
@Injectable({
  providedIn: 'root'
})
export class AuthService {
  /** Reactive view of the current user (profile, preferences). */
  private readonly _user = signal<ModelsUser | undefined>(undefined);
  readonly user = this._user.asReadonly();
  currentUserRoles: ModelsRoleWithPermissions[] = [];
  redirectUrl?: string;
  private loaded = false;
  private pendingSession$?: Observable<boolean>;
  private _permissions = new BehaviorSubject<Set<string>>(new Set<string>());
  permissions$ = this._permissions.asObservable();

  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly authApi = inject(AuthApiService);
  private readonly userService = inject(UserService);

  constructor() {
    // Clean up any JWT persisted by previous versions of the UI
    if (this.isBrowser) {
      try {
        localStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
      } catch {
        // storage unavailable: nothing to clean
      }
    }
  }

  get currentUser(): ModelsUser | undefined {
    return this._user();
  }

  set currentUser(user: ModelsUser | undefined) {
    this._user.set(user);
  }

  /**
   * Returns whether the session has been checked against the API
   */
  isLoaded(): boolean {
    return this.loaded;
  }

  setLoaded(loaded: boolean): void {
    this.loaded = loaded;
  }

  isAuthenticated(): boolean {
    return !!this.currentUser;
  }

  /**
   * Resolves whether the user is authenticated, calling the API only once (cached afterwards).
   * Never calls the API during server-side rendering (the auth cookie is not forwarded): resolves false.
   */
  ensureSession(): Observable<boolean> {
    if (this.loaded) {
      return of(this.isAuthenticated());
    }
    return this.loadSession();
  }

  /**
   * Fetches the current user and his roles from the API (cookie authentication).
   * Concurrent calls share the same in-flight request.
   */
  loadSession(): Observable<boolean> {
    if (!this.isBrowser) {
      return of(false);
    }
    if (!this.pendingSession$) {
      const context = new HttpContext().set(SKIP_AUTH_REDIRECT, true);
      this.pendingSession$ = this.userService.getUserSelf('body', false, {context}).pipe(
        switchMap(user => this.userService.listRolesWithPermissionsForUser(user.ID!, 'body', false, {context}).pipe(
          tap(roles => this.setCurrentUser(user, roles)),
        )),
        map(() => true),
        catchError(() => {
          this.setCurrentUser(undefined);
          return of(false);
        }),
        finalize(() => {
          this.loaded = true;
          this.pendingSession$ = undefined;
        }),
        shareReplay({bufferSize: 1, refCount: false}),
      );
    }
    return this.pendingSession$;
  }

  setCurrentUser(user?: ModelsUser, roles?: ModelsRoleWithPermissions[]): void {
    this.currentUser = user;
    this.setCurrentUserRoles(roles ?? []);
  }

  setCurrentUserRoles(roles: ModelsRoleWithPermissions[]): void {
    this.currentUserRoles = roles;
    // Load permissions from the user roles
    this.permissions.clear();
    if (roles) {
      for (const role of roles) {
        if (role.permissions) {
          for (const permission of role.permissions) {
            if (permission.value) {
              this.permissions.add(permission.value);
            }
          }
        }
      }
    }
    this.notifyPermissionsChanged();
  }

  /**
   * Asks the backend to clear the auth cookie, then resets the local state (even if the call fails).
   */
  logout(): Observable<void> {
    return this.authApi.logout('body', false, {
      context: new HttpContext().set(SKIP_AUTH_REDIRECT, true),
    }).pipe(
      catchError(() => of(undefined)),
      map(() => undefined),
      tap(() => this.clearSession()),
    );
  }

  /**
   * Resets the local authentication state (no API call).
   * The session is considered checked: the user is anonymous until the next login.
   */
  clearSession(): void {
    this.setCurrentUser(undefined);
    this.pendingSession$ = undefined;
    this.loaded = true;
  }

  setRedirectUrl(url?: string) {
    this.redirectUrl = url;
  }

  currentUserHasRole(role: string): boolean {
    if (!this.currentUser || !this.currentUserRoles) {
      return false;
    }

    for (const roleKey in this.currentUserRoles) {
      if (this.currentUserRoles[roleKey].name === role) {
        return true;
      }
    }

    return false;
  }

  currentUserHasPermission(permission: string | string[]): boolean {
    return !this.currentUser ? false : hasPermissions(permission, this.permissions);
  }

  private get permissions(): Set<string> {
    return this._permissions.getValue();
  }

  private set permissions(val: Set<string>) {
    this._permissions.next(val);
  }

  private notifyPermissionsChanged() {
    this._permissions.next(new Set(this.permissions));
  }

}
