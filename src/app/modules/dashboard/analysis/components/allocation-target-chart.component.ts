import {ChangeDetectionStrategy, Component, computed, input} from '@angular/core';
import {formatPercent} from '@shared/utils/portfolio';

export interface AllocationBar {
  key: string;
  label: string;
  actual: number;
  target?: number | null;
}

/** Horizontal bars of the actual weight per key with the target as a marker (fractions). */
@Component({
  selector: 'app-allocation-target-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="flex flex-col gap-2 m-0 p-0 list-none" [attr.aria-label]="ariaLabel()">
      @for (r of rows(); track r.key) {
        <li class="grid grid-cols-[8rem_1fr_6.5rem] items-center gap-3 text-sm">
          <span class="truncate" [title]="r.label">{{ r.label }}</span>
          <span class="relative h-3 rounded bg-surface-100 dark:bg-surface-800">
            <span class="absolute inset-y-0 left-0 rounded bg-primary-500" [style.width.%]="r.actualPct"></span>
            @if (r.targetPct !== null) {
              <span class="absolute -inset-y-1 w-0.5 bg-surface-900 dark:bg-surface-0" [style.left.%]="r.targetPct" [title]="r.targetLabel"></span>
            }
          </span>
          <span class="text-right tabular-nums text-surface-600 dark:text-surface-300">{{ r.actualLabel }}@if (r.targetPct !== null) { <span class="text-surface-400"> / {{ r.targetLabel }}</span> }</span>
        </li>
      }
    </ul>
  `,
})
export class AllocationTargetChartComponent {
  readonly bars = input.required<AllocationBar[]>();
  readonly locale = input('en');
  readonly ariaLabel = input('');

  protected readonly rows = computed(() => {
    const max = Math.max(1e-9, ...this.bars().map(b => Math.max(b.actual, b.target ?? 0)));
    const fmt = (v: number) => formatPercent(v, this.locale(), 'ratio', 1);
    return this.bars().map(b => ({
      key: b.key, label: b.label,
      actualPct: Math.max(0, b.actual) / max * 100,
      targetPct: b.target === null || b.target === undefined ? null : b.target / max * 100,
      actualLabel: fmt(b.actual), targetLabel: b.target === null || b.target === undefined ? '' : fmt(b.target),
    }));
  });
}
