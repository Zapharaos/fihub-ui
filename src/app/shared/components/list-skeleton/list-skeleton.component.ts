import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Skeleton } from 'primeng/skeleton';

/**
 * Loading placeholder for a bordered list / table: `rows` lines, each with an
 * optional leading circle (icon/avatar), a title + subtitle and a trailing value.
 */
@Component({
  selector: 'app-list-skeleton',
  imports: [Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './list-skeleton.component.html',
})
export class ListSkeletonComponent {
  /** Number of placeholder rows. */
  readonly rows = input(6);
  /** Show a leading circle on each row. */
  readonly leading = input(true);

  protected readonly rowList = computed(() => Array.from({ length: this.rows() }, (_, i) => i));
}
