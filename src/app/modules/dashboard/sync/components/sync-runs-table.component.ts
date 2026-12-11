import {ChangeDetectionStrategy, Component, input, output} from '@angular/core';
import {TranslatePipe} from '@ngx-translate/core';
import {TableLazyLoadEvent, TableModule} from 'primeng/table';
import {Skeleton} from 'primeng/skeleton';
import {Tooltip} from 'primeng/tooltip';
import {ModelsAdminSyncRun, ModelsSyncRun} from '@core/api';
import {UtcDatePipe} from '@shared/pipes/utc-date.pipe';
import {syncErrorKey} from '@modules/dashboard/accounts/sync.utils';
import {SyncStatusTagComponent} from './sync-status-tag.component';
import {formatDuration, SYNC_RUNS_PAGE_SIZES} from '../utils/sync-runs';

export type SyncRunRow = ModelsSyncRun & Partial<Pick<ModelsAdminSyncRun, 'error_detail'>>;

/** Paginated table of sync runs (user history, account tab, admin supervision). */
@Component({
  selector: 'app-sync-runs-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, TableModule, Skeleton, Tooltip, UtcDatePipe, SyncStatusTagComponent],
  template: `
    <div class="section-card overflow-hidden">
      <p-table styleClass="data-table !border-0 !rounded-none" [value]="runs()" [lazy]="true" (onLazyLoad)="onLazy($event)" [paginator]="paginator()"
               [rows]="rows()" [first]="first()" [totalRecords]="total()" [rowsPerPageOptions]="pageSizes"
               [showCurrentPageReport]="true" currentPageReportTemplate="{first} - {last} / {totalRecords}"
               [loading]="loading()" [showLoader]="false" [rowHover]="true" dataKey="id" [tableStyle]="{'min-width': '48rem'}">
        <ng-template #header>
          <tr>
            <th>{{ 'sync.runs.columns.started' | translate }}</th>
            @if (showAccount()) { <th>{{ 'sync.runs.columns.account' | translate }}</th> }
            @if (showUser()) { <th>{{ 'sync.runs.columns.user' | translate }}</th> }
            <th>{{ 'sync.runs.columns.status' | translate }}</th>
            <th>{{ 'sync.runs.columns.trigger' | translate }}</th>
            <th class="num">{{ 'sync.runs.columns.imported' | translate }}</th>
            <th class="num">{{ 'sync.runs.columns.duplicates' | translate }}</th>
            <th class="num">{{ 'sync.runs.columns.duration' | translate }}</th>
            <th class="col-actions"></th>
          </tr>
        </ng-template>
        <ng-template #loadingbody>
          @for (i of [1, 2, 3, 4, 5]; track i) {
            <tr>
              @for (j of skeletonCols(); track j) { <td><p-skeleton width="80%" /></td> }
            </tr>
          }
        </ng-template>
        <ng-template #emptymessage>
          <tr>
            <td [attr.colspan]="skeletonCols().length">
              <div class="flex flex-col items-center gap-2 py-10 text-center">
                <span class="w-11 h-11 rounded-full bg-surface-100 dark:bg-surface-800 flex items-center justify-center"><i class="pi pi-sync text-surface-400"></i></span>
                <span class="text-sm text-surface-500">{{ (filtered() ? 'sync.runs.empty-filtered' : 'sync.runs.empty') | translate }}</span>
              </div>
            </td>
          </tr>
        </ng-template>
        <ng-template #body let-run>
          <tr class="cursor-pointer" tabindex="0" (click)="rowSelect.emit(run)" (keydown.enter)="rowSelect.emit(run)">
            <td class="whitespace-nowrap">
              <div class="flex flex-col">
                <span class="text-sm">{{ (run.started_at || run.created_at) | utcDate: {dateStyle: 'medium', timeStyle: 'short'} }}</span>
                @if (run.attempt > 1) { <span class="text-[11px] text-surface-500">{{ 'sync.runs.attempt' | translate: {n: run.attempt} }}</span> }
              </div>
            </td>
            @if (showAccount()) {
              <td>
                <div class="flex flex-col min-w-0">
                  <span class="text-sm font-medium truncate max-w-[12rem]">{{ run.account_name || '—' }}</span>
                  @if (run.provider) { <span class="text-xs text-surface-500">{{ 'accounts.sync.providers.' + run.provider | translate }}</span> }
                </div>
              </td>
            }
            @if (showUser()) { <td class="text-sm truncate max-w-[14rem]">{{ run.user_email || run.user_id }}</td> }
            <td>
              <div class="flex items-center gap-1.5">
                <app-sync-status-tag [status]="run.status" />
                @if (run.error_code) {
                  <i class="pi pi-info-circle !text-xs text-red-500" [pTooltip]="errorKey(run.error_code) | translate" tooltipPosition="top"></i>
                }
              </div>
            </td>
            <td class="text-sm text-surface-600 dark:text-surface-300">
              <i class="pi {{ run.trigger === 'schedule' ? 'pi-clock' : run.trigger === 'initial' ? 'pi-link' : 'pi-user' }} !text-[11px] mr-1 text-surface-400"></i>{{ 'accounts.sync.trigger.' + run.trigger | translate }}
            </td>
            <td class="num text-sm" [class.font-semibold]="run.imported > 0">{{ run.imported ?? 0 }}</td>
            <td class="num text-sm text-surface-500">{{ run.duplicates ?? 0 }}</td>
            <td class="num text-sm">{{ duration(run.duration_ms) }}</td>
            <td class="col-actions"><i class="pi pi-chevron-right !text-[10px] text-surface-400"></i></td>
          </tr>
        </ng-template>
      </p-table>
    </div>
  `,
})
export class SyncRunsTableComponent {
  readonly runs = input<SyncRunRow[]>([]);
  readonly loading = input(false);
  readonly total = input(0);
  readonly first = input(0);
  readonly rows = input(25);
  readonly paginator = input(true);
  readonly showAccount = input(true);
  readonly showUser = input(false);
  readonly filtered = input(false);
  readonly page = output<{page: number; pageSize: number}>();
  readonly rowSelect = output<SyncRunRow>();

  protected readonly pageSizes = SYNC_RUNS_PAGE_SIZES;
  protected readonly duration = formatDuration;
  protected readonly errorKey = syncErrorKey;

  protected skeletonCols(): number[] {
    return Array.from({length: 7 + (this.showAccount() ? 1 : 0) + (this.showUser() ? 1 : 0)}, (_, i) => i);
  }

  protected onLazy(event: TableLazyLoadEvent): void {
    const pageSize = event.rows ?? this.rows();
    const page = Math.floor((event.first ?? 0) / pageSize) + 1;
    if (page !== Math.floor(this.first() / this.rows()) + 1 || pageSize !== this.rows()) {
      this.page.emit({page: pageSize !== this.rows() ? 1 : page, pageSize});
    }
  }
}
