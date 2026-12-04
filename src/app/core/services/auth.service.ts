import {inject, Injectable, PLATFORM_ID} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';
import {ModelsUser, ModelsRoleWithPermissions} from "@core/api";
import {hasPermissions} from "@shared/utils/permissions";
import {BehaviorSubject} from "rxjs";
import {LocalStorageKeys} from "@shared/models/local-storage";

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  currentUser: ModelsUser | undefined;
  currentUserRoles: ModelsRoleWithPermissions[] = [];
  redirectUrl?: string;
  private loaded = false;
  private _permissions = new BehaviorSubject<Set<string>>(new Set<string>());
  permissions$ = this._permissions.asObservable();
  private readonly localStorageKey = LocalStorageKeys.AuthToken;
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /**
   * Returns whether the authentication service has been loaded
   * (i.e. the current user has been fetched from the API)
   */
  isLoaded(): boolean {
    return this.loaded;
  }

  /**
   * Set the loaded status of the authentication service
   * @param loaded
   */
  setLoaded(loaded: boolean): void {
    this.loaded = loaded;
  }

  getToken(): string | undefined {
    if (!this.isBrowser) {
      return undefined;
    }
    return localStorage.getItem(this.localStorageKey) || undefined;
  }

  setToken(token: string): void {
    if (this.isBrowser) {
      localStorage.setItem(this.localStorageKey, token);
    }
  }

  /**
   * Returns whether the stored token exists and is not expired (based on the JWT `exp` claim).
   * Tokens without a readable `exp` claim are considered valid (the API remains the source of truth).
   */
  hasValidToken(): boolean {
    const token = this.getToken();
    if (!token) {
      return false;
    }
    const exp = AuthService.getTokenExpiration(token);
    if (exp === null) {
      return true;
    }
    return exp * 1000 > Date.now();
  }

  /**
   * Decodes the JWT payload and returns its `exp` claim (seconds since epoch), or null if unavailable.
   * Note: the signature is NOT verified here, this is only used for client-side UX decisions.
   */
  static getTokenExpiration(token: string): number | null {
    try {
      const payload = token.split('.')[1];
      if (!payload) {
        return null;
      }
      const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64 + '='.repeat((4 - base64.length % 4) % 4);
      const decoded = JSON.parse(atob(padded));
      return typeof decoded?.exp === 'number' ? decoded.exp : null;
    } catch {
      return null;
    }
  }

  isAuthenticated(): boolean {
    return !!this.currentUser;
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

  logout() {
    this.setCurrentUser(undefined);
    this.setLoaded(false);
    if (this.isBrowser) {
      localStorage.removeItem(this.localStorageKey);
    }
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
