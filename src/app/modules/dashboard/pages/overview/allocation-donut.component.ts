import {ChangeDetectionStrategy, Component, computed, input} from '@angular/core';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {MoneyPipe} from '@shared/pipes/money.pipe';
import {formatDecimal} from '@shared/utils/decimal';
import {Allocation, buildDonutSlices, MAX_SLICES} from './chart-utils';

/**
 * Allocation doughnut (no external chart library): a compact ring with the total in its center and,
 * beside it on wide cards / below it in narrow ones, a legend with per item the color, label (and flag
 * when given), amount, percentage and a thin proportional bar. Smallest items are merged into "Others".
 */
@Component({
  selector: 'app-allocation-donut',
  imports: [TranslatePipe, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (slices().length === 0) {
      <p class="text-sm text-surface-500 m-0">{{ 'dashboard.allocation.empty' | translate }}</p>
    } @else {
      <div class="flex flex-col sm:flex-row lg:flex-col items-center gap-5">
        <div class="relative size-40 shrink-0">
          <svg viewBox="0 0 42 42" class="size-full" role="img" [attr.aria-label]="'dashboard.allocation.aria' | translate">
            <circle cx="21" cy="21" r="15.9155" fill="none" class="stroke-surface-100 dark:stroke-surface-800" stroke-width="4.5" />
            @for (slice of slices(); track slice.id) {
              <circle cx="21" cy="21" r="15.9155" fill="none" stroke-width="4.5"
                      [attr.stroke]="slice.color" [attr.stroke-dasharray]="slice.dash" [attr.stroke-dashoffset]="slice.offset">
                <title>{{ slice.label }} : {{ pct(slice.weight) }}</title>
              </circle>
            }
          </svg>
          <div class="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
            <span class="text-[10px] uppercase tracking-wider text-surface-500">{{ 'dashboard.allocation.center-total' | translate }}</span>
            <span class="text-sm font-semibold tabular-nums leading-tight break-all">{{ total() | money: currency() }}</span>
          </div>
        </div>
        <ul class="flex flex-col gap-3 m-0 p-0 list-none w-full min-w-0">
          @for (slice of slices(); track slice.id) {
            <li class="flex flex-col gap-1 text-sm">
              <div class="flex items-center gap-2 min-w-0">
                <span class="inline-block size-2.5 rounded-full shrink-0" [style.background]="slice.color"></span>
                @if (slice.image) { <img [src]="slice.image" alt="" width="16" height="12" class="rounded-sm shrink-0" /> }
                <span class="truncate flex-1 min-w-0" [class.text-surface-500]="slice.other" [title]="slice.label">{{ slice.label }}</span>
                @if (slice.value !== undefined) {
                  <span class="font-mono tabular-nums text-xs shrink-0">{{ amount(slice.value) | money: currency() }}</span>
                }
                <span class="font-mono tabular-nums text-xs text-surface-500 shrink-0 w-12 text-right">{{ pct(slice.weight) }}</span>
              </div>
              <div class="h-1 rounded-full bg-surface-100 dark:bg-surface-800 overflow-hidden ml-[1.125rem]" aria-hidden="true">
                <div class="h-full rounded-full" [style.width.%]="slice.weight" [style.background]="slice.color"></div>
              </div>
            </li>
          }
        </ul>
      </div>
    }
  `,
})
export class AllocationDonutComponent {
  readonly items = input.required<Allocation[]>();
  readonly total = input<string>('0');
  /** Items shown before the smallest are merged into "Others". */
  readonly maxSlices = input(MAX_SLICES);
  readonly currency = input<string | undefined>();

  constructor(private translateService: TranslateService) {}

  protected pct(weight: number): string {
    return `${formatDecimal(weight.toFixed(1), this.translateService.getCurrentLang() ?? 'en')} %`;
  }

  protected amount(value: number): string {
    return value.toFixed(2);
  }

  protected readonly slices = computed(() => buildDonutSlices(this.items(), this.translateService.instant('dashboard.allocation.other'), this.maxSlices()));
}
