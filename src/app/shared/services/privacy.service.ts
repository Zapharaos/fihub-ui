import {computed, inject, Injectable} from '@angular/core';
import {Observable, tap} from 'rxjs';
import {ModelsUser, UserService} from '@core/api';
import {AuthService} from '@core/services/auth.service';

/** Privacy preference "hide all amounts", persisted per user on the backend. */
@Injectable({providedIn: 'root'})
export class PrivacyService {
  private readonly auth = inject(AuthService);
  private readonly userService = inject(UserService);

  /** Placeholder shown instead of any amount while privacy is on. */
  readonly mask = '******';

  readonly hideAmounts = computed(() => this.auth.user()?.hide_amounts === true);

  setHideAmounts(hide: boolean): Observable<ModelsUser> {
    return this.userService.updateUserPreferences({hide_amounts: hide}).pipe(
      tap((user) => (this.auth.currentUser = user)),
    );
  }
}
