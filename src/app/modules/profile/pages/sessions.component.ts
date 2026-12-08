import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {Router} from '@angular/router';
import {TranslatePipe} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {ProgressSpinner} from 'primeng/progressspinner';
import {ModelsSession, SessionService} from '@core/api';
import {AuthService} from '@core/services/auth.service';
import {NotificationService} from '@shared/services/notification.service';
import {WorldMapComponent} from '@shared/components/world-map/world-map.component';
import {LanguageService} from '@shared/services/language.service';
import {countryName, flagUrl} from '@shared/utils/country';
import {UtcDatePipe} from '@shared/pipes/utc-date.pipe';
import {handleErrors} from '@shared/utils/errors';

/** Short "Browser · OS" label from a user agent. */
export function describeUserAgent(ua: string | undefined | null): string {
  if (!ua) return '—';
  const browser = /Edg\//.test(ua) ? 'Edge'
    : /OPR\/|Opera/.test(ua) ? 'Opera'
    : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome'
    : /Safari\//.test(ua) ? 'Safari'
    : /curl\//i.test(ua) ? 'curl'
    : null;
  const os = /Windows/.test(ua) ? 'Windows'
    : /Android/.test(ua) ? 'Android'
    : /iPhone|iPad|iOS/.test(ua) ? 'iOS'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS'
    : /Linux/.test(ua) ? 'Linux'
    : null;
  if (browser && os) return `${browser} · ${os}`;
  return browser ?? os ?? ua.slice(0, 40);
}

/** Active sessions of the current user, with revocation. */
@Component({
  selector: 'app-sessions',
  imports: [TranslatePipe, Button, ProgressSpinner, UtcDatePipe, WorldMapComponent],
  template: `
    <div class="flex flex-col gap-6">
      <section
        class="rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900/40 p-6 sm:p-8">
        <div class="flex flex-wrap items-start justify-between gap-3 mb-6">
          <div class="flex flex-col gap-0.5">
            <h2 class="text-base font-semibold m-0">{{ 'profile.sessions.title' | translate }}</h2>
            <p class="text-xs text-surface-500 dark:text-surface-400 m-0">
              {{ 'profile.sessions.description' | translate }}
            </p>
          </div>
          @if (others() > 0) {
            <p-button size="small" severity="danger" [outlined]="true" icon="pi pi-sign-out" [loading]="busy()"
                      (onClick)="revokeOthers()" label="{{ 'profile.sessions.revoke-others' | translate }}"/>
          }
        </div>

        @if (loading()) {
          <div class="flex justify-center py-10">
            <p-progressspinner strokeWidth="4" [style]="{ width: '2.25rem', height: '2.25rem' }" />
          </div>
        } @else if (error()) {
          <div class="py-8 text-center text-sm text-surface-500">
            {{ 'profile.sessions.error' | translate }}
          </div>
        } @else {
          @if (countries().length) {
            <div class="mb-7">
              <app-world-map [countries]="countries()" [lang]="lang()"/>
            </div>
          }

          <ul class="flex flex-col divide-y divide-surface-200 dark:divide-surface-800 list-none m-0 p-0">
            @for (s of sessions(); track s.id) {
              <li class="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
                @if (flag(s); as src) {
                  <img [src]="src" [alt]="country(s)" width="28" height="21" class="rounded-sm shadow-sm shrink-0"/>
                } @else {
                  <span
                    class="inline-flex items-center justify-center w-7 h-6 rounded-sm bg-surface-200 dark:bg-surface-700 text-surface-500 shrink-0">
                    <i class="pi text-xs" [class]="icon(s)"></i>
                  </span>
                }

                <div class="flex flex-col min-w-0 flex-1">
                  <div class="flex items-center gap-2">
                    <span class="text-sm font-medium truncate">{{ deviceLabel(s) }}</span>
                    @if (s.current) {
                      <span
                        class="px-2 py-0.5 rounded-full text-[11px] font-medium bg-primary-100 dark:bg-primary-500/15 text-primary-700 dark:text-primary-400">
                        {{ 'profile.sessions.current' | translate }}
                      </span>
                    }
                  </div>
                  <span class="text-xs text-surface-500 dark:text-surface-400 truncate">
                    @if (country(s)) {
                      {{ country(s) }} ·
                    }
                    {{ s.ip_address || '—' }}
                    @if (s.last_seen_at) {
                      · {{ s.last_seen_at | utcDate: dateTime }}
                    }
                  </span>
                </div>

                @if (s.current) {
                  <p-button
                    size="small"
                    severity="secondary"
                    [text]="true"
                    icon="pi pi-sign-out"
                    [label]="'actions.logout' | translate"
                    (onClick)="logout()" />
                } @else {
                  <p-button
                    size="small"
                    severity="danger"
                    [text]="true"
                    icon="pi pi-times"
                    [label]="'profile.sessions.revoke' | translate"
                    [disabled]="busy()"
                    (onClick)="revoke(s)" />
                }
              </li>
            } @empty {
              <li class="py-8 text-center text-sm text-surface-500">
                {{ 'profile.sessions.empty' | translate }}
              </li>
            }
          </ul>
        }
      </section>
    </div>
  `,
})
export class SessionsComponent implements OnInit {
  private readonly api = inject(SessionService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(NotificationService);

  protected readonly dateTime: Intl.DateTimeFormatOptions = {dateStyle: 'medium', timeStyle: 'short'};
  protected readonly sessions = signal<ModelsSession[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly busy = signal(false);
  private readonly language = inject(LanguageService);
  protected readonly lang = () => this.language.language?.code ?? 'en';
  protected readonly countries = computed(() =>
    this.sessions().map((s) => s.country_code ?? '').filter((code) => code.length === 2));

  ngOnInit(): void {
    this.load();
  }

  protected others(): number {
    return this.sessions().filter((s) => !s.current).length;
  }

  protected load(): void {
    this.api.listSessions().subscribe({
      next: (list) => {
        this.sessions.set(list ?? []);
        this.error.set(false);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }

  protected revoke(s: ModelsSession): void {
    if (!s.id) return;
    this.busy.set(true);
    this.api.revokeSession(s.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.showToastSuccess('profile.sessions.revoked');
        this.load();
      },
      error: (e: Error) => {
        this.busy.set(false);
        handleErrors(e, this.toast);
      },
    });
  }

  protected revokeOthers(): void {
    this.busy.set(true);
    this.api.revokeOtherSessions().subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.showToastSuccess('profile.sessions.revoked-others');
        this.load();
      },
      error: (e: Error) => {
        this.busy.set(false);
        handleErrors(e, this.toast);
      },
    });
  }

  protected logout(): void {
    this.auth.logout().subscribe(() => this.router.navigate(['/']));
  }

  protected icon(s: ModelsSession): string {
    return /mobile|android|iphone|ipad/i.test(s.user_agent ?? '') ? 'pi-mobile' : 'pi-desktop';
  }

  protected flag(s: ModelsSession): string | null {
    return flagUrl(s.country_code);
  }

  protected country(s: ModelsSession): string {
    return countryName(s.country_code, this.lang());
  }

  protected deviceLabel(s: ModelsSession): string {
    return describeUserAgent(s.user_agent);
  }
}
