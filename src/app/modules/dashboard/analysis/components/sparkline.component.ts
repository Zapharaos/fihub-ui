import {ChangeDetectionStrategy, Component, computed, input} from '@angular/core';
import {sparklinePoints} from '../analysis-utils';

/** Tiny line of a position's recent prices, green when up over the window, red otherwise. */
@Component({
  selector: 'app-sparkline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (points()) {
      <svg [attr.width]="width()" [attr.height]="height()" [attr.viewBox]="'0 0 ' + width() + ' ' + height()" aria-hidden="true" class="overflow-visible">
        <polyline [attr.points]="points()" fill="none" stroke-width="1.5" [attr.stroke]="up() ? 'var(--p-green-500, #22c55e)' : 'var(--p-red-500, #ef4444)'" />
      </svg>
    }
  `,
})
export class SparklineComponent {
  readonly values = input<number[] | null | undefined>([]);
  readonly width = input(80);
  readonly height = input(24);

  protected readonly points = computed(() => sparklinePoints(this.values(), this.width(), this.height()));
  protected readonly up = computed(() => {
    const v = this.values() ?? [];
    return v.length < 2 || v[v.length - 1] >= v[0];
  });
}
