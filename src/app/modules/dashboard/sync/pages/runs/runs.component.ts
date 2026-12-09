import {Component, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {catchError, forkJoin, map, of, switchMap, tap} from 'rxjs';
import {TranslatePipe} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {Skeleton} from 'primeng/skeleton';
import {ModelsAccount, ModelsSyncRun, SyncService, AccountsService} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {handleErrors} from '@shared/utils/errors';
import {DashboardContentLayoutComponent} from '@modules/dashboard/layouts/dashboard-content-layout/dashboard-content-layout.component';
import {SyncRunsTableComponent} from '../../components/sync-runs-table.component';
import {SyncRunsFiltersComponent} from '../../components/sync-runs-filters.component';
import {
  defaultSyncRunFilters,
  hasSyncRunFilters,
  queryParamsToSyncRunFilters,
  successRate,
  SyncRunFilters,
  syncRunFiltersToQuery,
  syncRunFiltersToQueryParams
} from '../../utils/sync-runs';

interface RunCounts {
  total: number;
  success: number;
  error: number;
}

/** Sync history of all the user's accounts, filters in the URL. */
@Component({
  selector: 'app-sync-runs',
  imports: [TranslatePipe, Button, Skeleton, RouterLink, DashboardContentLayoutComponent, SyncRunsTableComponent, SyncRunsFiltersComponent],
  template: `
    <app-dashboard-content-layout title="sync.title" subTitle="sync.sub-title" [actionsTemplate]="actions" [contentTemplate]="content" />
    <ng-template #actions>
      <p-button severity="secondary" [outlined]="true" icon="pi pi-wallet" [label]="'sync.manage-accounts' | translate" routerLink="/dashboard/accounts" />
    </ng-template>
    <ng-template #content>
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="kpi-tile">
          <span class="kpi-label">{{ 'sync.kpi.runs' | translate }}</span>
          <span class="kpi-value">@if (counts(); as c) { {{ c.total }} } @else { <p-skeleton width="3rem" height="1.5rem" /> }</span>
          <span class="kpi-hint">{{ (filtered() ? 'sync.kpi.filtered' : 'sync.kpi.all') | translate }}</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-label">{{ 'sync.kpi.success-rate' | translate }}</span>
          <span class="kpi-value text-green-600 dark:text-green-400">@if (counts(); as c) { {{ rate(c) ?? '—' }}@if (rate(c) !== undefined) {<span class="text-sm"> %</span>} } @else { <p-skeleton width="3rem" height="1.5rem" /> }</span>
          <span class="kpi-hint">{{ 'sync.kpi.success-count' | translate: {count: counts()?.success ?? 0} }}</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-label">{{ 'sync.kpi.errors' | translate }}</span>
          <span class="kpi-value" [class.text-red-600]="(counts()?.error ?? 0) > 0" [class.dark:text-red-400]="(counts()?.error ?? 0) > 0">@if (counts(); as c) { {{ c.error }} } @else { <p-skeleton width="3rem" height="1.5rem" /> }</span>
          <span class="kpi-hint">{{ 'sync.kpi.errors-hint' | translate }}</span>
        </div>
        <div class="kpi-tile">
          <span class="kpi-label">{{ 'sync.kpi.accounts' | translate }}</span>
          <span class="kpi-value">{{ syncedAccounts().length }}</span>
          <span class="kpi-hint">{{ 'sync.kpi.accounts-hint' | translate }}</span>
        </div>
      </div>

      <app-sync-runs-filters [filters]="filters()" [accounts]="syncedAccounts()" (filtersChange)="navigate($event)" (clear)="navigate(clearFilters())" />

      <app-sync-runs-table [runs]="runs()" [loading]="loading()" [total]="total()" [rows]="filters().pageSize"
                           [first]="(filters().page - 1) * filters().pageSize" [filtered]="filtered()"
                           (page)="navigate({...filters(), page: $event.page, pageSize: $event.pageSize})"
                           (rowSelect)="open($event)" />
    </ng-template>
  `,
})
export class SyncRunsComponent implements OnInit {
  private readonly syncService = inject(SyncService);
  private readonly accountsService = inject(AccountsService);
  private readonly notificationService = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly filters = signal<SyncRunFilters>(defaultSyncRunFilters());
  protected readonly runs = signal<ModelsSyncRun[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(true);
  protected readonly counts = signal<RunCounts | undefined>(undefined);
  protected readonly syncedAccounts = signal<ModelsAccount[]>([]);
  protected readonly filtered = signal(false);

  ngOnInit(): void {
    this.accountsService.listAccounts(true).subscribe({
      next: accounts => this.syncedAccounts.set(accounts.filter(a => !!a.sync_provider)),
      error: () => this.syncedAccounts.set([]),
    });

    this.route.queryParams.pipe(
      map(params => queryParamsToSyncRunFilters(params)),
      tap(f => {
        this.filters.set(f);
        this.filtered.set(hasSyncRunFilters(f));
        this.loading.set(true);
      }),
      switchMap(f => {
        const q = syncRunFiltersToQuery(f);
        const count = (status?: string[]) => this.syncService.listSyncRuns(q.accountId, status ?? q.status, q.trigger, q.provider, q.errorCode, q.from, q.to, 1, 1)
          .pipe(map(p => p.total ?? 0), catchError(() => of(0)));
        return forkJoin({
          page: this.syncService.listSyncRuns(q.accountId, q.status, q.trigger, q.provider, q.errorCode, q.from, q.to, q.page, q.pageSize),
          success: count(['success']),
          error: count(['error']),
        }).pipe(catchError(error => {
          handleErrors(error, this.notificationService);
          return of(undefined);
        }));
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(result => {
      this.loading.set(false);
      if (!result) {
        return;
      }
      this.runs.set(result.page.items ?? []);
      this.total.set(result.page.total ?? 0);
      // Status filters narrow the counters too: a filter on "error" gives 0 success
      const statuses = this.filters().statuses;
      this.counts.set({
        total: result.page.total ?? 0,
        success: !statuses.length || statuses.includes('success') ? result.success : 0,
        error: !statuses.length || statuses.includes('error') ? result.error : 0,
      });
    });
  }

  protected rate(c: RunCounts): number | undefined {
    return successRate(c.success, c.error);
  }

  protected clearFilters(): SyncRunFilters {
    return {...defaultSyncRunFilters(), pageSize: this.filters().pageSize};
  }

  protected navigate(f: SyncRunFilters): void {
    this.router.navigate([], {relativeTo: this.route, queryParams: syncRunFiltersToQueryParams(f), replaceUrl: true});
  }

  protected open(run: ModelsSyncRun): void {
    this.router.navigate(['/dashboard/sync', run.id]);
  }
}
