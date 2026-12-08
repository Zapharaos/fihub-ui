import {ChangeDetectionStrategy, Component, computed, input} from '@angular/core';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {ModelsTransactionStatsAllocation} from '@core/api';
import {DecimalAmountPipe} from '@shared/pipes/decimal-amount.pipe';
import {formatDecimal} from '@shared/utils/decimal';
import {buildDonutSlices} from './chart-utils';

/** Doughnut of the cost basis allocation (no external chart library). */
@Component({
  selector: 'app-allocation-donut',
  imports: [TranslatePipe, DecimalAmountPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (slices().length === 0) {
      <p class="text-sm text-surface-500 m-0">{{ 'dashboard.allocation.empty' | translate }}</p>
    } @else {
      <div class="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-4">
        <svg viewBox="0 0 42 42" class="size-36 shrink-0" role="img" [attr.aria-label]="'dashboard.allocation.aria' | translate">
          <circle cx="21" cy="21" r="15.9155" fill="none" class="stroke-surface-100 dark:stroke-surface-800" stroke-width="6" />
          @for (slice of slices(); track slice.id) {
            <circle cx="21" cy="21" r="15.9155" fill="none" stroke-width="6"
                    [attr.stroke]="slice.color" [attr.stroke-dasharray]="slice.dash" [attr.stroke-dashoffset]="slice.offset">
              <title>{{ slice.label }} : {{ slice.weight.toFixed(2) }} %</title>
            </circle>
          }
        </svg>
        <ul class="flex flex-col gap-1.5 m-0 p-0 list-none w-full min-w-0">
          @for (slice of slices(); track slice.id) {
            <li class="flex items-center justify-between gap-2 text-sm">
              <span class="flex items-center gap-2 min-w-0">
                <span class="inline-block size-2.5 rounded-full shrink-0" [style.background]="slice.color"></span>
                <span class="truncate">{{ slice.label }}</span>
              </span>
              <span class="text-xs text-surface-500 shrink-0">{{ pct(slice.weight) }}</span>
            </li>
          }
        </ul>
      </div>
      <p class="text-xs text-surface-500 m-0 mt-3">{{ 'dashboard.allocation.total' | translate }} {{ total() | decimalAmount: currency() }}</p>
    }
  `,
})
export class AllocationDonutComponent {
  readonly items = input.required<ModelsTransactionStatsAllocation[]>();
  readonly total = input<string>('0');
  readonly currency = input<string | undefined>();

  constructor(private translateService: TranslateService) {}

  protected pct(weight: number): string {
    return `${formatDecimal(weight.toFixed(1), this.translateService.getCurrentLang() ?? 'en')} %`;
  }

  protected readonly slices = computed(() => buildDonutSlices(this.items(), this.translateService.instant('dashboard.allocation.other')));
}
