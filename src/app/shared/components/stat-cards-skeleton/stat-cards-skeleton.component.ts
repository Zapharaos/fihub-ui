import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Skeleton } from 'primeng/skeleton';

/**
 * Loading placeholder for a row of KPI tiles (big value + small caption), as shown
 * on the dashboard, the purchases list and the analytics page. `gridClass` lets the
 * caller reuse the exact responsive grid of the real tiles.
 */
@Component({
  selector: 'app-stat-cards-skeleton',
  imports: [Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './stat-cards-skeleton.component.html',
})
export class StatCardsSkeletonComponent {
  /** Number of tiles. */
  readonly count = input(4);
  /** Grid classes of the real tiles, so the placeholder does not jump on load. */
  readonly gridClass = input('grid grid-cols-2 sm:grid-cols-4 gap-3');

  protected readonly tiles = computed(() => Array.from({ length: this.count() }, (_, i) => i));
}
