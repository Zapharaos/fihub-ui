import {SKIP_AUTH_REDIRECT} from "@core/services/auth.service";
import {HttpContext} from "@angular/common/http";
import {Injectable} from '@angular/core';
import {ModelsUser, ModelsUserWithPassword} from "@core/api";
import {firstValueFrom, from, Observable} from "rxjs";
import {AuthService as JwtAuthService} from "@core/api/api/auth.service";
import {AuthService} from "@core/services/auth.service";

/**
 * Outcome of the password step: either the user is logged in,
 * or two-factor authentication is enabled and a code must be sent with the challenge token.
 */
export type LoginResult =
  | {user: ModelsUser; challengeToken?: undefined}
  | {user?: undefined; challengeToken: string};

@Injectable({
  providedIn: 'root'
})
export class LoginService {

  constructor(
    private authService: AuthService,
    private JwtAuthService: JwtAuthService
  ) {
  }

  /**
   * Logs the user in: the backend sets the HttpOnly auth cookie.
   * The token returned in the body (kept by the backend for API clients) is deliberately ignored.
   * When two-factor authentication is enabled, no cookie is set yet: the challenge token is returned instead.
   */
  login(user: ModelsUserWithPassword): Observable<LoginResult> {
    return from((async (): Promise<LoginResult> => {
      const response = await firstValueFrom(this.JwtAuthService.getToken(user));
      if (response?.two_factor_required && response.challenge_token) {
        return {challengeToken: response.challenge_token};
      }
      return {user: await this.loadUser()};
    })());
  }

  /**
   * Completes a login with the code of the authenticator app (or a recovery code).
   */
  verifyTwoFactor(challengeToken: string, code: string): Observable<ModelsUser> {
    return from((async () => {
      await firstValueFrom(this.JwtAuthService.verifyTwoFactorLogin({challenge_token: challengeToken, code}, 'body', false,
        // An expired challenge (401) is handled by the login page: no global "session expired" redirect
        {context: new HttpContext().set(SKIP_AUTH_REDIRECT, true)}));
      return this.loadUser();
    })());
  }

  /** Loads the current user and his roles using the freshly set cookie */
  private async loadUser(): Promise<ModelsUser> {
    this.authService.clearSession();
    this.authService.setLoaded(false);
    const authenticated = await firstValueFrom(this.authService.loadSession());
    if (!authenticated || !this.authService.currentUser) {
      throw new Error('Unable to load the authenticated user');
    }
    return this.authService.currentUser;
  }
}
