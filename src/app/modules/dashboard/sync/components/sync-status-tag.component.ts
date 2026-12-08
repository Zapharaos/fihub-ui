import {ChangeDetectionStrategy, Component, computed, input} from '@angular/core';
import {TranslatePipe} from '@ngx-translate/core';
import {ModelsSyncRunStatus} from '@core/api';

const STYLES: Record<string, {cls: string; icon: string}> = {
  success: {cls: 'bg-green-500/10 text-green-700 dark:text-green-400', icon: 'pi-check'},
  error: {cls: 'bg-red-500/10 text-red-700 dark:text-red-400', icon: 'pi-times'},
  running: {cls: 'bg-blue-500/10 text-blue-700 dark:text-blue-400', icon: 'pi-spin pi-spinner'},
  queued: {cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-400', icon: 'pi-clock'},
};

/** Status chip of a sync run. */
@Component({
  selector: 'app-sync-status-tag',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <span class="inline-flex items-center gap-1 h-6 px-2 rounded-full text-xs font-medium whitespace-nowrap" [class]="style().cls">
      <i class="pi {{ style().icon }} !text-[10px]" aria-hidden="true"></i>{{ 'accounts.sync.status.' + (status() ?? 'never') | translate }}
    </span>
  `,
})
export class SyncStatusTagComponent {
  readonly status = input<ModelsSyncRunStatus | string | null | undefined>();
  protected readonly style = computed(() => STYLES[this.status() ?? ''] ?? {cls: 'bg-surface-500/10 text-surface-600 dark:text-surface-300', icon: 'pi-minus'});
}
