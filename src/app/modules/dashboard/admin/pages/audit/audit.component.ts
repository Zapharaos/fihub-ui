import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute, Router} from '@angular/router';
import {FormsModule} from '@angular/forms';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {finalize, startWith} from 'rxjs';
import {Button} from 'primeng/button';
import {DatePicker} from 'primeng/datepicker';
import {InputText} from 'primeng/inputtext';
import {MultiSelect} from 'primeng/multiselect';
import {Paginator, PaginatorState} from 'primeng/paginator';
import {PrimeTemplate} from 'primeng/api';
import {ProgressSpinner} from 'primeng/progressspinner';
import {Select} from 'primeng/select';
import {TableModule} from 'primeng/table';
import {Tag} from 'primeng/tag';
import {AuditService, ModelsAuditEvent, ModelsLoginCountryStats} from '@core/api';
import {WorldMapComponent} from '@shared/components/world-map/world-map.component';
import {UtcDatePipe} from '@shared/pipes/utc-date.pipe';
import {LanguageService} from '@shared/services/language.service';
import {NotificationService} from '@shared/services/notification.service';
import {countryName, flagUrl} from '@shared/utils/country';
import {handleErrors} from '@shared/utils/errors';
import {describeUserAgent} from '@modules/profile/pages/sessions.component';

export type AuditView = 'history' | 'suspicious' | 'countries';

/** Event types the backend records (see models.AuditEventTypes). */
export const AUDIT_EVENT_TYPES = [
  'login_success', 'login_failure', 'login_suspicious', 'logout', 'password_reset', 'password_change',
  'user_register', 'user_update', 'user_delete', 'user_preferences_update', 'avatar_update', 'avatar_delete',
  'session_revoke', 'mcp_token_create', 'mcp_token_revoke', 'permission_change', 'role_change', 'broker_change',
  'user_broker_change', 'account_change', 'account_sync', 'asset_change', 'transaction_create', 'transaction_update', 'transaction_delete',
  'transaction_import', 'transaction_export', 'notification_change', 'other',
] as const;

const PAGE_SIZE = 25;

/** Start (or end) of the picked local day, as an ISO instant. */
function dayBoundary(date: Date | null, end: boolean): string | undefined {
  if (!date) return undefined;
  const d = new Date(date);
  if (end) d.setHours(23, 59, 59, 999); else d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

/** Admin audit: global history (filters + pagination), suspicious logins and logins by country. */
@Component({
  selector: 'app-admin-audit',
  imports: [
    FormsModule, TranslatePipe, Button, DatePicker, InputText, MultiSelect, Paginator, PrimeTemplate,
    ProgressSpinner, Select, TableModule, Tag, UtcDatePipe, WorldMapComponent,
  ],
  template: `
    <div class="flex flex-col gap-5">
      <nav class="inline-flex self-start p-1 rounded-lg bg-surface-100 dark:bg-surface-800 gap-1 overflow-x-auto max-w-full">
        @for (v of views; track v.id) {
          <button type="button" (click)="selectView(v.id)" [attr.aria-pressed]="view() === v.id"
                  class="inline-flex items-center gap-2 h-8 px-3 rounded-md text-sm font-medium whitespace-nowrap transition-colors"
                  [class]="view() === v.id
                    ? 'bg-surface-0 dark:bg-surface-700 text-surface-900 dark:text-surface-0 shadow-sm'
                    : 'text-surface-500 dark:text-surface-400 hover:text-surface-700 dark:hover:text-surface-200'">
            <i class="text-xs" [class]="v.icon"></i>
            {{ 'admin.audit.views.' + v.id | translate }}
          </button>
        }
      </nav>

      @if (view() === 'history') {
        <section class="flex flex-col gap-4">
          <p class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'admin.audit.historyDesc' | translate }}</p>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div class="flex flex-col gap-1.5">
              <span class="text-xs font-medium uppercase tracking-wide text-surface-500">{{ 'admin.audit.search' | translate }}</span>
              <input pInputText type="search" class="w-full !py-1.5 !text-sm" [ngModel]="search()"
                     (ngModelChange)="search.set($event)" (keyup.enter)="applyHistoryFilters()"
                     (blur)="applyHistoryFilters()" [placeholder]="'admin.audit.searchPlaceholder' | translate"/>
            </div>
            <div class="flex flex-col gap-1.5">
              <span class="text-xs font-medium uppercase tracking-wide text-surface-500">{{ 'admin.audit.types.label' | translate }}</span>
              <p-multiselect size="small" appendTo="body" [options]="typeOptions()" optionLabel="label" optionValue="value"
                             [ngModel]="types()" (ngModelChange)="types.set($event); applyHistoryFilters()"
                             [placeholder]="'admin.audit.all' | translate" styleClass="w-full"/>
            </div>
            <div class="flex flex-col gap-1.5">
              <span class="text-xs font-medium uppercase tracking-wide text-surface-500">{{ 'admin.audit.status.label' | translate }}</span>
              <p-select size="small" appendTo="body" [options]="statusOptions()" optionLabel="label" optionValue="value"
                        [ngModel]="status()" (ngModelChange)="status.set($event); applyHistoryFilters()"
                        [showClear]="true" [placeholder]="'admin.audit.all' | translate" styleClass="w-full"/>
            </div>
            <div class="flex flex-col gap-1.5">
              <span class="text-xs font-medium uppercase tracking-wide text-surface-500">{{ 'admin.audit.from' | translate }}</span>
              <p-datepicker appendTo="body" [ngModel]="from()" (ngModelChange)="from.set($event); applyHistoryFilters()"
                            [showButtonBar]="true" styleClass="w-full" [inputStyleClass]="'!py-1.5 !text-sm'"/>
            </div>
            <div class="flex flex-col gap-1.5">
              <span class="text-xs font-medium uppercase tracking-wide text-surface-500">{{ 'admin.audit.to' | translate }}</span>
              <p-datepicker appendTo="body" [ngModel]="to()" (ngModelChange)="to.set($event); applyHistoryFilters()"
                            [showButtonBar]="true" styleClass="w-full" [inputStyleClass]="'!py-1.5 !text-sm'"/>
            </div>
          </div>

          @if (userId()) {
            <div class="flex items-center gap-2 text-sm">
              <p-tag icon="pi pi-user" severity="secondary" [value]="'admin.audit.userFilter' | translate"/>
              <span class="font-mono text-xs text-surface-500">{{ userId() }}</span>
              <p-button size="small" [text]="true" severity="secondary" icon="pi pi-times" (onClick)="clearUser()"/>
            </div>
          }

          <div class="text-sm text-surface-600 dark:text-surface-300">
            {{ 'admin.audit.eventsCount' | translate: {count: total()} }}
          </div>

          <div class="rounded-xl border border-surface-200 dark:border-surface-800 overflow-hidden">
            <p-table styleClass="data-table !border-0 !rounded-none" [value]="items()" [loading]="loading()" [tableStyle]="{'min-width': '56rem'}">
              <ng-template pTemplate="header">
                <tr>
                  <th>{{ 'admin.audit.date' | translate }}</th>
                  <th>{{ 'admin.audit.event' | translate }}</th>
                  <th>{{ 'admin.audit.user' | translate }}</th>
                  <th>{{ 'admin.audit.country' | translate }}</th>
                  <th>{{ 'admin.audit.device' | translate }}</th>
                  <th>{{ 'admin.audit.ip' | translate }}</th>
                </tr>
              </ng-template>
              <ng-template pTemplate="body" let-e>
                <tr>
                  <td class="whitespace-nowrap text-surface-500">{{ e.occurred_at | utcDate: dateTime }}</td>
                  <td>
                    <div class="flex items-center gap-2">
                      <p-tag [value]="typeLabel(e.event_type) | translate" [severity]="severity(e)"/>
                      @if (resource(e); as r) {
                        <span class="text-xs text-surface-500 font-mono truncate max-w-[10rem]">{{ r }}</span>
                      }
                    </div>
                  </td>
                  <td>
                    @if (e.user_id) {
                      <button type="button" class="flex flex-col text-left hover:text-primary-500 bg-transparent border-0 p-0 cursor-pointer text-inherit"
                              (click)="filterUser(e.user_id)">
                        <span class="font-medium">{{ e.user_name || e.user_email || '—' }}</span>
                        @if (e.user_name && e.user_email) {
                          <span class="cell-sub">{{ e.user_email }}</span>
                        }
                      </button>
                    } @else {
                      <span class="text-surface-400">—</span>
                    }
                  </td>
                  <td>
                    <span class="flex items-center gap-2">
                      @if (flag(e.country_code); as f) {<img [src]="f" width="20" height="15" alt="" class="rounded-sm"/>}
                      {{ country(e.country_code) }}
                    </span>
                  </td>
                  <td class="text-surface-600 dark:text-surface-300">{{ device(e.user_agent) }}</td>
                  <td class="font-mono text-xs text-surface-500">{{ e.ip_address || '—' }}</td>
                </tr>
              </ng-template>
              <ng-template pTemplate="emptymessage">
                <tr><td colspan="6" class="text-center text-surface-500 py-8">{{ 'admin.audit.empty' | translate }}</td></tr>
              </ng-template>
            </p-table>
          </div>
          @if (total() > pageSize) {
            <p-paginator [rows]="pageSize" [totalRecords]="total()" [first]="(page() - 1) * pageSize"
                         (onPageChange)="onPage($event)"/>
          }
        </section>
      }

      @if (view() === 'suspicious') {
        <section class="flex flex-col gap-4">
          <p class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'admin.audit.suspiciousDesc' | translate }}</p>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div class="flex flex-col gap-1.5">
              <span class="text-xs font-medium uppercase tracking-wide text-surface-500">{{ 'admin.audit.from' | translate }}</span>
              <p-datepicker appendTo="body" [ngModel]="from()" (ngModelChange)="from.set($event); applySuspiciousFilters()"
                            [showButtonBar]="true" styleClass="w-full" [inputStyleClass]="'!py-1.5 !text-sm'"/>
            </div>
            <div class="flex flex-col gap-1.5">
              <span class="text-xs font-medium uppercase tracking-wide text-surface-500">{{ 'admin.audit.to' | translate }}</span>
              <p-datepicker appendTo="body" [ngModel]="to()" (ngModelChange)="to.set($event); applySuspiciousFilters()"
                            [showButtonBar]="true" styleClass="w-full" [inputStyleClass]="'!py-1.5 !text-sm'"/>
            </div>
          </div>

          <div class="rounded-xl border border-surface-200 dark:border-surface-800 overflow-hidden">
            <p-table styleClass="data-table !border-0 !rounded-none" [value]="items()" [loading]="loading()" [tableStyle]="{'min-width': '48rem'}">
              <ng-template pTemplate="header">
                <tr>
                  <th>{{ 'admin.audit.date' | translate }}</th>
                  <th>{{ 'admin.audit.user' | translate }}</th>
                  <th>{{ 'admin.audit.country' | translate }}</th>
                  <th>{{ 'admin.audit.device' | translate }}</th>
                  <th></th>
                </tr>
              </ng-template>
              <ng-template pTemplate="body" let-e>
                <tr>
                  <td class="whitespace-nowrap text-surface-500">{{ e.occurred_at | utcDate: dateTime }}</td>
                  <td>
                    <div class="flex flex-col">
                      <span class="font-medium">{{ e.user_name || e.user_email || '—' }}</span>
                      @if (e.user_name && e.user_email) {
                        <span class="cell-sub">{{ e.user_email }}</span>
                      }
                    </div>
                  </td>
                  <td>
                    <span class="flex items-center gap-2">
                      @if (flag(e.country_code); as f) {<img [src]="f" width="20" height="15" alt="" class="rounded-sm"/>}
                      {{ country(e.country_code) }}
                    </span>
                  </td>
                  <td class="text-surface-600 dark:text-surface-300">{{ device(e.user_agent) }}</td>
                  <td class="num whitespace-nowrap">
                    @if (e.user_id) {
                      <p-button size="small" [text]="true" severity="secondary" icon="pi pi-history"
                                [label]="'admin.audit.viewHistory' | translate" (onClick)="openUserHistory(e.user_id)"/>
                    }
                  </td>
                </tr>
              </ng-template>
              <ng-template pTemplate="emptymessage">
                <tr><td colspan="5" class="text-center text-surface-500 py-8">{{ 'admin.audit.suspiciousEmpty' | translate }}</td></tr>
              </ng-template>
            </p-table>
          </div>
          @if (total() > pageSize) {
            <p-paginator [rows]="pageSize" [totalRecords]="total()" [first]="(page() - 1) * pageSize"
                         (onPageChange)="onPage($event)"/>
          }
        </section>
      }

      @if (view() === 'countries') {
        <section class="flex flex-col gap-4">
          <p class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'admin.audit.countriesDesc' | translate }}</p>
          @if (loading()) {
            <div class="flex justify-center py-10">
              <p-progressspinner strokeWidth="4" [style]="{width: '2.25rem', height: '2.25rem'}"/>
            </div>
          } @else if (countries().length === 0) {
            <div class="rounded-xl border border-dashed border-surface-300 dark:border-surface-700 p-10 text-center text-sm text-surface-500">
              {{ 'admin.audit.countriesEmpty' | translate }}
            </div>
          } @else {
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
              @for (tile of totals(); track tile.key) {
                <div class="rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900/40 p-4 flex flex-col gap-1">
                  <span class="text-xs uppercase tracking-wide text-surface-500">{{ 'admin.audit.' + tile.key | translate }}</span>
                  <span class="text-2xl font-semibold" [class.text-red-500]="tile.key === 'totalSuspicious' && tile.value > 0">{{ tile.value }}</span>
                </div>
              }
            </div>

            <app-world-map [countries]="countryCodes()" [lang]="lang()"/>

            <div class="rounded-xl border border-surface-200 dark:border-surface-800 overflow-hidden">
              <p-table styleClass="data-table !border-0 !rounded-none" [value]="countries()" [tableStyle]="{'min-width': '36rem'}">
                <ng-template pTemplate="header">
                  <tr>
                    <th>{{ 'admin.audit.country' | translate }}</th>
                    <th class="num">{{ 'admin.audit.logins' | translate }}</th>
                    <th class="num">{{ 'admin.audit.suspicious' | translate }}</th>
                    <th class="w-[35%]">{{ 'admin.audit.share' | translate }}</th>
                  </tr>
                </ng-template>
                <ng-template pTemplate="body" let-c>
                  <tr>
                    <td>
                      <span class="flex items-center gap-2">
                        @if (flag(c.country_code); as f) {<img [src]="f" width="20" height="15" alt="" class="rounded-sm"/>}
                        {{ country(c.country_code) }}
                      </span>
                    </td>
                    <td class="num tabular-nums">{{ c.count }}</td>
                    <td class="num tabular-nums" [class.text-red-500]="(c.suspicious_count ?? 0) > 0">{{ c.suspicious_count ?? 0 }}</td>
                    <td>
                      <div class="h-2 rounded-full bg-surface-100 dark:bg-surface-800 overflow-hidden">
                        <div class="h-full rounded-full bg-primary-500" [style.width.%]="share(c.count ?? 0)"></div>
                      </div>
                    </td>
                  </tr>
                </ng-template>
              </p-table>
            </div>
          }
        </section>
      }
    </div>
  `,
})
export class AuditComponent implements OnInit {
  private readonly api = inject(AuditService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(NotificationService);
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);
  private readonly langChange = toSignal(this.translate.onLangChange.pipe(startWith(null)));

  protected readonly pageSize = PAGE_SIZE;
  protected readonly dateTime: Intl.DateTimeFormatOptions = {dateStyle: 'medium', timeStyle: 'short'};
  protected readonly views: { id: AuditView; icon: string }[] = [
    {id: 'history', icon: 'pi pi-history'},
    {id: 'suspicious', icon: 'pi pi-exclamation-triangle'},
    {id: 'countries', icon: 'pi pi-globe'},
  ];

  protected readonly view = signal<AuditView>('history');
  protected readonly loading = signal(false);
  protected readonly items = signal<ModelsAuditEvent[]>([]);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly countries = signal<ModelsLoginCountryStats[]>([]);

  // Filters
  protected readonly search = signal('');
  protected readonly types = signal<string[]>([]);
  protected readonly status = signal<string | null>(null);
  protected readonly from = signal<Date | null>(null);
  protected readonly to = signal<Date | null>(null);
  protected readonly userId = signal<string | null>(null);

  protected readonly typeOptions = computed(() =>
    (this.langChange(), AUDIT_EVENT_TYPES.map((value) => ({value, label: this.translate.instant(this.typeLabel(value))}))));
  protected readonly statusOptions = computed(() => (this.langChange(), [
    {value: 'success', label: this.translate.instant('admin.audit.status.success')},
    {value: 'failure', label: this.translate.instant('admin.audit.status.failure')},
  ]));
  protected readonly countryCodes = computed(() => this.countries().map((c) => c.country_code ?? ''));
  protected readonly totals = computed(() => {
    const list = this.countries();
    return [
      {key: 'totalLogins', value: list.reduce((n, c) => n + (c.count ?? 0), 0)},
      {key: 'totalSuspicious', value: list.reduce((n, c) => n + (c.suspicious_count ?? 0), 0)},
      {key: 'totalCountries', value: list.length},
    ];
  });

  ngOnInit(): void {
    // Deep links: ?view=suspicious|countries|history&user=<id>
    this.route.queryParamMap.subscribe((params) => {
      const view = params.get('view');
      this.view.set(view === 'suspicious' || view === 'countries' ? view : 'history');
      this.userId.set(params.get('user'));
      this.page.set(1);
      this.load();
    });
  }

  protected lang(): string {
    return this.language.language?.code ?? 'en';
  }

  protected typeLabel(type: string | undefined): string {
    return `admin.audit.types.${type && (AUDIT_EVENT_TYPES as readonly string[]).includes(type) ? type : 'other'}`;
  }

  protected severity(e: ModelsAuditEvent): 'success' | 'danger' | 'warn' | 'secondary' {
    if (e.event_type === 'login_suspicious') return 'warn';
    if (e.status === 'failure') return 'danger';
    return e.event_type?.startsWith('login') ? 'success' : 'secondary';
  }

  protected resource(e: ModelsAuditEvent): string {
    return e.resource_type ? `${e.resource_type}${e.resource_id ? ':' + e.resource_id.slice(0, 8) : ''}` : '';
  }

  protected flag(code: string | undefined): string | null {
    return flagUrl(code);
  }

  protected country(code: string | undefined): string {
    return code ? countryName(code, this.lang()) : '—';
  }

  protected device(ua: string | undefined): string {
    return describeUserAgent(ua);
  }

  protected share(count: number): number {
    const max = Math.max(...this.countries().map((c) => c.count ?? 0), 1);
    return Math.round((count / max) * 100);
  }

  // Navigation (the query string is the source of truth, so views are deep-linkable)
  protected selectView(view: AuditView): void {
    this.router.navigate([], {queryParams: {view: view === 'history' ? null : view, user: this.userId()}, queryParamsHandling: 'merge'});
  }

  protected filterUser(id: string): void {
    this.router.navigate([], {queryParams: {view: null, user: id}, queryParamsHandling: 'merge'});
  }

  protected clearUser(): void {
    this.router.navigate([], {queryParams: {user: null}, queryParamsHandling: 'merge'});
  }

  protected openUserHistory(id: string): void {
    this.filterUser(id);
  }

  protected applyHistoryFilters(): void {
    this.page.set(1);
    this.load();
  }

  protected applySuspiciousFilters(): void {
    this.page.set(1);
    this.load();
  }

  protected onPage(state: PaginatorState): void {
    this.page.set((state.page ?? 0) + 1);
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    const done = () => this.loading.set(false);
    const failed = (e: Error) => {
      this.items.set([]);
      handleErrors(e, this.toast);
    };

    switch (this.view()) {
      case 'history':
        this.api.listAuditEvents(
          this.userId() ?? undefined, this.types().length ? this.types() : undefined, this.status() ?? undefined,
          dayBoundary(this.from(), false), dayBoundary(this.to(), true), this.search().trim() || undefined,
          this.page(), PAGE_SIZE,
        ).pipe(finalize(done)).subscribe({
          next: (res) => {
            this.items.set(res.items ?? []);
            this.total.set(res.total ?? 0);
          },
          error: failed,
        });
        break;
      case 'suspicious':
        this.api.listSuspiciousLogins(
          dayBoundary(this.from(), false), dayBoundary(this.to(), true), this.page(), PAGE_SIZE,
        ).pipe(finalize(done)).subscribe({
          next: (res) => {
            this.items.set(res.items ?? []);
            this.total.set(res.total ?? 0);
          },
          error: failed,
        });
        break;
      case 'countries':
        this.api.listLoginCountries(this.userId() ?? undefined).pipe(finalize(done)).subscribe({
          next: (list) => this.countries.set(list ?? []),
          error: (e: Error) => {
            this.countries.set([]);
            handleErrors(e, this.toast);
          },
        });
        break;
    }
  }
}
