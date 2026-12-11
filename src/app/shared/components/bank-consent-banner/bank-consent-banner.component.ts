import {Component, computed, inject, OnInit, PLATFORM_ID, signal} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';
import {RouterLink} from '@angular/router';
import {TranslatePipe} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {BankService, ModelsBankConnection} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {BANK_SETTINGS_ROUTE, bankErrorKey, connectionsNeedingAttention, daysUntil} from '@shared/utils/bank';

/** sessionStorage key of the dismissed banner. */
export const BANK_BANNER_DISMISSED_KEY = 'bank.banner.dismissed';

/** Global banner shown when a bank connection consent is expiring or expired, with a Reconnect CTA. */
@Component({
  selector: 'app-bank-consent-banner',
  imports: [RouterLink, TranslatePipe, Button],
  template: `
    @if (visible()) {
      <div role="alert" class="bank-banner flex flex-col sm:flex-row sm:items-center gap-3 mb-6 p-4 rounded-xl border text-sm"
           [class]="expired() ? 'border-red-300 bg-red-50 dark:bg-red-950/30 dark:border-red-900' : 'border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900'">
        <i class="pi" [class.pi-exclamation-circle]="expired()" [class.pi-clock]="!expired()"></i>
        <span class="flex-1">
          @if (attention().length === 1) {
            {{ (expired() ? 'bank.banner.expired-one' : 'bank.banner.expiring-one') | translate: {name: attention()[0].aspsp_name, days: days(attention()[0])} }}
          } @else {
            {{ 'bank.banner.many' | translate: {count: attention().length} }}
          }
        </span>
        <div class="flex gap-2">
          @if (attention().length === 1) {
            <p-button size="small" [label]="'bank.banner.reconnect' | translate" [loading]="renewing()" (onClick)="reconnect(attention()[0])" />
          } @else {
            <p-button size="small" [label]="'bank.banner.manage' | translate" [routerLink]="settingsRoute" />
          }
          <p-button size="small" [text]="true" severity="secondary" icon="pi pi-times" [ariaLabel]="'actions.close' | translate" (onClick)="dismiss()" />
        </div>
      </div>
    }
  `,
})
export class BankConsentBannerComponent implements OnInit {
  private readonly bankService = inject(BankService);
  private readonly notifications = inject(NotificationService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly settingsRoute = BANK_SETTINGS_ROUTE;
  readonly connections = signal<ModelsBankConnection[]>([]);
  readonly dismissed = signal(false);
  readonly renewing = signal(false);

  readonly attention = computed(() => connectionsNeedingAttention(this.connections()));
  readonly expired = computed(() => this.attention().some(c => c.status === 'expired'));
  readonly visible = computed(() => !this.dismissed() && this.attention().length > 0);

  ngOnInit(): void {
    if (!this.isBrowser) {
      return;
    }
    this.dismissed.set(sessionStorage.getItem(BANK_BANNER_DISMISSED_KEY) === '1');
    if (this.dismissed()) {
      return;
    }
    // Silent: the banner is a hint, errors (e.g. feature disabled) must not bother the user.
    this.bankService.listBankConnections().subscribe({next: list => this.connections.set(list ?? []), error: () => undefined});
  }

  days(c: ModelsBankConnection): number {
    return Math.max(0, daysUntil(c.valid_until) ?? 0);
  }

  reconnect(c: ModelsBankConnection): void {
    this.renewing.set(true);
    this.bankService.renewBankConnection(c.id!).subscribe({
      next: res => res.url ? this.redirect(res.url) : this.renewing.set(false),
      error: err => {
        this.renewing.set(false);
        this.notifications.showToastError(bankErrorKey(err));
      },
    });
  }

  dismiss(): void {
    this.dismissed.set(true);
    if (this.isBrowser) {
      sessionStorage.setItem(BANK_BANNER_DISMISSED_KEY, '1');
    }
  }

  redirect(url: string): void {
    window.location.assign(url);
  }
}
