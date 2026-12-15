import {RouterLink} from '@angular/router';
import {Component, inject, OnInit, signal} from '@angular/core';
import {TranslatePipe} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {ToggleSwitch} from 'primeng/toggleswitch';
import {Paginator, PaginatorState} from 'primeng/paginator';
import {ListSkeletonComponent} from '@shared/components/list-skeleton/list-skeleton.component';
import {FormsModule} from '@angular/forms';
import {ModelsNotification, NotificationService as NotificationApiService} from '@core/api';
import {InboxService} from '@shared/services/inbox.service';
import {NotificationService} from '@shared/services/notification.service';
import {UtcDatePipe} from '@shared/pipes/utc-date.pipe';
import {handleErrors} from '@shared/utils/errors';
import {NotificationView, toNotificationView} from './notification-view';

const PAGE_SIZE = 20;

/** Notification inbox: list, read/unread state, mark all read, delete. */
@Component({
  selector: 'app-notifications',
  imports: [RouterLink, TranslatePipe, Button, ToggleSwitch, Paginator, FormsModule, UtcDatePipe, ListSkeletonComponent],
  template: `
    <div class="flex flex-col gap-6">
      <header class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-col gap-1">
          <h1 class="text-xl font-semibold tracking-tight m-0">{{ 'notifications.title' | translate }}</h1>
          <p class="text-sm text-surface-500 dark:text-surface-400 m-0">{{ 'notifications.subtitle' | translate }}</p>
        </div>
        <div class="flex flex-wrap items-center gap-4">
          <div class="flex items-center gap-2 text-sm text-surface-500">
            <p-toggleswitch inputId="unread-only" [ngModel]="unreadOnly()" (onChange)="setUnreadOnly($event.checked)" />
            <label for="unread-only">{{ 'notifications.unread-only' | translate }}</label>
          </div>
          <p-button
            size="small"
            severity="secondary"
            icon="pi pi-check"
            [label]="'notifications.mark-all' | translate"
            [disabled]="unread() === 0"
            (onClick)="markAll()" />
          <p-button size="small" severity="secondary" icon="pi pi-cog" routerLink="/settings/notifications"
                    [label]="'notification-settings.title' | translate" />
        </div>
      </header>

      @if (loading()) {
        <app-list-skeleton [rows]="6" />
      } @else {
        <ul class="flex flex-col divide-y divide-surface-200 dark:divide-surface-800 rounded-xl border border-surface-200 dark:border-surface-800 m-0 p-0 list-none">
          @for (n of items(); track n.id) {
            @let v = view(n);
            <li class="flex items-start gap-3 p-4" [class.bg-primary-500/5]="!n.read_at">
              <span class="w-9 h-9 shrink-0 rounded-full flex items-center justify-center" [class]="toneClass(v)">
                <i [class]="'pi ' + v.icon" class="text-sm"></i>
              </span>
              <div class="flex flex-col items-start gap-0.5 flex-1 min-w-0 text-left">
                <span class="text-sm font-medium flex items-center gap-2">
                  @if (!n.read_at) {
                    <span class="w-1.5 h-1.5 rounded-full bg-primary-500 shrink-0"></span>
                  }
                  {{ v.titleKey | translate }}
                </span>
                <span class="text-sm text-surface-600 dark:text-surface-300">{{ v.bodyKey | translate: v.params }}</span>
                @if (v.link) {
                  <a [routerLink]="v.link.path" [queryParams]="v.link.query" (click)="!n.read_at && markRead(n)"
                     class="text-sm text-primary-500 hover:underline">{{ 'notifications.view-details' | translate }} <i class="pi pi-arrow-right text-xs"></i></a>
                }
                <span class="text-xs text-surface-400">{{ n.created_at | utcDate: dateTime }}</span>
              </div>
              <div class="flex items-center shrink-0">
                @if (!n.read_at) {
                  <p-button
                    size="small"
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-check"
                    [attr.aria-label]="'notifications.mark-read' | translate"
                    (onClick)="markRead(n)" />
                }
                <p-button
                  size="small"
                  [text]="true"
                  severity="danger"
                  icon="pi pi-trash"
                  [attr.aria-label]="'notifications.delete' | translate"
                  (onClick)="remove(n)" />
              </div>
            </li>
          } @empty {
            <li class="py-12 flex flex-col items-center gap-2 text-center">
              <i class="pi pi-bell-slash text-2xl text-surface-400"></i>
              <span class="text-sm text-surface-500">
                {{ (unreadOnly() ? 'notifications.empty-unread' : 'notifications.empty.title') | translate }}
              </span>
            </li>
          }
        </ul>
        @if (total() > pageSize) {
          <p-paginator [rows]="pageSize" [totalRecords]="total()" [first]="(page() - 1) * pageSize" (onPageChange)="onPage($event)" />
        }
      }
    </div>
  `,
})
export class NotificationsComponent implements OnInit {
  private readonly api = inject(NotificationApiService);
  private readonly inbox = inject(InboxService);
  private readonly toast = inject(NotificationService);

  protected readonly pageSize = PAGE_SIZE;
  protected readonly dateTime: Intl.DateTimeFormatOptions = {dateStyle: 'medium', timeStyle: 'short'};
  protected readonly items = signal<ModelsNotification[]>([]);
  protected readonly total = signal(0);
  protected readonly unread = signal(0);
  protected readonly page = signal(1);
  protected readonly loading = signal(true);
  protected readonly unreadOnly = signal(false);

  ngOnInit(): void {
    this.load();
  }

  protected view(n: ModelsNotification): NotificationView {
    return toNotificationView(n);
  }

  protected toneClass(v: NotificationView): string {
    switch (v.tone) {
      case 'warn': return 'bg-amber-500/10 text-amber-600 dark:text-amber-400';
      case 'success': return 'bg-primary-500/10 text-primary-600 dark:text-primary-400';
      default: return 'bg-primary-500/10 text-primary-600 dark:text-primary-400';
    }
  }

  protected load(): void {
    this.api.listNotifications(this.unreadOnly() || undefined, this.page(), PAGE_SIZE).subscribe({
      next: (res) => {
        this.items.set(res.items ?? []);
        this.total.set(res.total ?? 0);
        this.unread.set(res.unread ?? 0);
        this.inbox.setUnreadCount(res.unread ?? 0);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected setUnreadOnly(v: boolean): void {
    this.unreadOnly.set(v);
    this.page.set(1);
    this.load();
  }

  protected onPage(e: PaginatorState): void {
    this.page.set((e.page ?? 0) + 1);
    this.load();
  }

  protected markRead(n: ModelsNotification): void {
    if (!n.id) return;
    this.api.markNotificationRead(n.id).subscribe({
      next: () => this.load(),
      error: (e: Error) => handleErrors(e, this.toast),
    });
  }

  protected markAll(): void {
    this.api.markAllNotificationsRead().subscribe({
      next: () => this.load(),
      error: (e: Error) => handleErrors(e, this.toast),
    });
  }

  protected remove(n: ModelsNotification): void {
    if (!n.id) return;
    this.api.deleteNotification(n.id).subscribe({
      next: () => {
        if (this.items().length === 1 && this.page() > 1) this.page.update((p) => p - 1);
        this.load();
      },
      error: (e: Error) => handleErrors(e, this.toast),
    });
  }
}
