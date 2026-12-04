import {Injectable} from '@angular/core';
import {ModelsUser, ModelsUserWithPassword} from "@core/api";
import {firstValueFrom, from, Observable} from "rxjs";
import {AuthService as JwtAuthService} from "@core/api/api/auth.service";
import {AuthService} from "@core/services/auth.service";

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
   * The token returned in the body (kept by the backend for compatibility) is deliberately ignored.
   */
  login(user: ModelsUserWithPassword): Observable<ModelsUser> {
    return from((async () => {
      await firstValueFrom(this.JwtAuthService.getToken(user));

      // Load the current user and his roles using the freshly set cookie
      this.authService.clearSession();
      this.authService.setLoaded(false);
      const authenticated = await firstValueFrom(this.authService.loadSession());
      if (!authenticated || !this.authService.currentUser) {
        throw new Error('Unable to load the authenticated user');
      }
      return this.authService.currentUser;
    })());
  }
}
