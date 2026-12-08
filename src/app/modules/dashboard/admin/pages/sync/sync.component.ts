import {Component, computed, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {ActivatedRoute, Router} from '@angular/router';
import {FormsModule} from '@angular/forms';
import {NgTemplateOutlet} from '@angular/common';
import {catchError, finalize, map, of, switchMap, tap} from 'rxjs';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {SelectButton} from 'primeng/selectbutton';
import {Skeleton} from 'primeng/skeleton';
import {Drawer} from 'primeng/drawer';
import {Button} from 'primeng/button';
import {ModelsAdminSyncRun, ModelsSyncStats, ModelsSyncStatsCount, SyncService} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {handleErrors} from '@shared/utils/errors';
import {toIsoDay, toUtcEndOfDayIso, toUtcMidnightIso} from '@shared/utils/date';
import {UtcDatePipe} from '@shared/pipes/utc-date.pipe';
import {BarChartComponent} from '@shared/components/charts/bar-chart.component';
import {BarInput} from '@shared/utils/portfolio-charts';
import {syncErrorKey} from '@modules/dashboard/accounts/sync.utils';
import {SyncRunsTableComponent} from '@modules/dashboard/sync/components/sync-runs-table.component';
import {SyncRunsFiltersComponent} from '@modules/dashboard/sync/components/sync-runs-filters.component';
import {SyncStatusTagComponent} from '@modules/dashboard/sync/components/sync-status-tag.component';
import {
  defaultSyncRunFilters,
  formatDuration,
  hasSyncRunFilters,
  queryParamsToSyncRunFilters,
  SyncRunFilters,
  syncRunFiltersToQuery,
  syncRunFiltersToQueryParams
} from '@modules/dashboard/sync/utils/sync-runs';

export type StatsWindow = 7 | 30 | 90;
const SUCCESS_COLOR = '#16a34a';
const ERROR_COLOR = '#dc2626';

/** Admin supervision of the synchronizations: stats of a window, by day / provider / error code, and every run. */
@Component({
  selector: 'app-admin-sync',
  imports: [
    FormsModule, NgTemplateOutlet, TranslatePipe, SelectButton, Skeleton, Drawer, Button, UtcDatePipe, BarChartComponent,
    SyncRunsTableComponent, SyncRunsFiltersComponent, SyncStatusTagComponent,
  ],
  templateUrl: './sync.component.html',
})
export class AdminSyncComponent implements OnInit {
  private readonly syncService = inject(SyncService);
  private readonly notificationService = inject(NotificationService);
  private readonly translateService = inject(TranslateService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly windows = [7, 30, 90].map(value => ({value, label: `${value} j`}));
  protected window: StatsWindow = 30;
  protected readonly stats = signal<ModelsSyncStats | undefined>(undefined);
  protected readonly statsLoading = signal(true);
  protected readonly statsFailed = signal(false);

  protected readonly filters = signal<SyncRunFilters>(defaultSyncRunFilters());
  protected readonly runs = signal<ModelsAdminSyncRun[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(true);
  protected readonly selected = signal<ModelsAdminSyncRun | undefined>(undefined);
  protected drawerVisible = false;

  protected readonly duration = formatDuration;
  protected readonly errorKey = syncErrorKey;
  protected readonly hasFilters = computed(() => hasSyncRunFilters(this.filters()));
  protected readonly locale = this.translateService.getCurrentLang() ?? 'en';
  protected readonly chartColors = [SUCCESS_COLOR, ERROR_COLOR];

  protected readonly byDay = computed<BarInput[]>(() =>
    (this.stats()?.by_day ?? []).map(d => ({label: d.key ?? '', parts: [d.success ?? 0, d.error ?? 0]})));

  ngOnInit(): void {
    this.loadStats();
    this.route.queryParams.pipe(
      map(params => queryParamsToSyncRunFilters(params)),
      tap(f => {
        this.filters.set(f);
        this.loading.set(true);
      }),
      switchMap(f => {
        const q = syncRunFiltersToQuery(f);
        return this.syncService.adminListSyncRuns(q.userId, q.accountId, q.status, q.trigger, q.provider, q.errorCode, q.search, q.from, q.to, q.page, q.pageSize)
          .pipe(catchError(error => {
            handleErrors(error, this.notificationService);
            return of(undefined);
          }));
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(page => {
      this.loading.set(false);
      this.runs.set(page?.items ?? []);
      this.total.set(page?.total ?? 0);
    });
  }

  protected loadStats(): void {
    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (this.window - 1));
    this.statsLoading.set(true);
    this.statsFailed.set(false);
    this.syncService.adminSyncStats(toUtcMidnightIso(from), toUtcEndOfDayIso(now))
      .pipe(finalize(() => this.statsLoading.set(false)))
      .subscribe({
        next: stats => this.stats.set(stats),
        error: () => {
          this.stats.set(undefined);
          this.statsFailed.set(true);
        },
      });
  }

  protected onWindowChange(window: StatsWindow): void {
    this.window = window;
    this.loadStats();
  }

  protected successRate(stats: ModelsSyncStats): string {
    const rate = stats.success_rate;
    if (rate === undefined || rate === null || !(stats.total)) return '—';
    // The API returns a ratio (0-1)
    return (rate * 100).toFixed(1);
  }

  /** Share (0-100) of a row in a breakdown list, for the inline bars. */
  protected share(row: ModelsSyncStatsCount, rows: ModelsSyncStatsCount[] | undefined): number {
    const max = Math.max(1, ...(rows ?? []).map(r => r.total ?? 0));
    return Math.round(((row.total ?? 0) / max) * 100);
  }

  /** Clicking a breakdown row filters the runs. */
  protected filterBy(key: 'providers' | 'errorCodes', value: string | undefined): void {
    if (!value) return;
    const now = new Date();
    const from = toIsoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (this.window - 1)));
    this.navigate({...this.filters(), [key]: [value], from, to: toIsoDay(now), page: 1});
  }

  protected navigate(f: SyncRunFilters): void {
    this.router.navigate([], {relativeTo: this.route, queryParams: syncRunFiltersToQueryParams(f), replaceUrl: true});
  }

  protected clear(): void {
    this.navigate({...defaultSyncRunFilters(), pageSize: this.filters().pageSize});
  }

  protected open(run: ModelsAdminSyncRun): void {
    this.selected.set(run);
    this.drawerVisible = true;
  }
}
