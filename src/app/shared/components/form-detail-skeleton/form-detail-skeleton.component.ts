import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Skeleton } from 'primeng/skeleton';

/**
 * Loading placeholder for form-heavy detail/settings pages (admin user & role
 * detail, purchase detail): a back link, a title and a configurable number of
 * bordered section cards, each with a heading and a few labelled field rows.
 */
@Component({
  selector: 'app-form-detail-skeleton',
  imports: [Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './form-detail-skeleton.component.html',
})
export class FormDetailSkeletonComponent {
  /** Number of section cards to render. */
  readonly sections = input(3);
  /** Number of field rows per section card. */
  readonly fields = input(3);

  protected readonly sectionList = computed(() => Array.from({ length: this.sections() }, (_, i) => i));
  protected readonly fieldList = computed(() => Array.from({ length: this.fields() }, (_, i) => i));
}
