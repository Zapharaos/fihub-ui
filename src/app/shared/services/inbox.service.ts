import {DestroyRef, effect, inject, Injectable, PLATFORM_ID, signal} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';
import {AuthService} from '@core/services/auth.service';
import {NotificationService as NotificationApiService} from '@core/api';

export const INBOX_POLL_INTERVAL_MS = 60_000;

/**
 * Backend notification inbox state (distinct from the toast NotificationService).
 * Exposes the unread count; polls every minute while a user is signed in (browser only).
 */
@Injectable({providedIn: 'root'})
export class InboxService {
  private readonly api = inject(NotificationApiService);
  private readonly auth = inject(AuthService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly _unreadCount = signal(0);
  readonly unreadCount = this._unreadCount.asReadonly();

  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    if (this.isBrowser) {
      effect(() => {
        const user = this.auth.user();
        this.stop();
        if (user) {
          this.refresh();
          this.timer = setInterval(() => this.refresh(), INBOX_POLL_INTERVAL_MS);
        } else {
          this._unreadCount.set(0);
        }
      });
      inject(DestroyRef).onDestroy(() => this.stop());
    }
  }

  refresh(): void {
    if (!this.isBrowser || !this.auth.user()) {
      return;
    }
    this.api.countUnreadNotifications().subscribe({
      next: (res) => this._unreadCount.set(res?.unread ?? 0),
      error: () => undefined,
    });
  }

  /** Local adjustment after a read/delete action, before the next refresh. */
  setUnreadCount(count: number): void {
    this._unreadCount.set(Math.max(0, count));
  }

  private stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
