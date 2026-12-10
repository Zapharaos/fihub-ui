import {ChangeDetectionStrategy, Component, computed, input} from '@angular/core';
import {TranslatePipe} from '@ngx-translate/core';
import {Tag} from 'primeng/tag';
import {AnalysisBucket} from '../analysis-api.service';
import {bucketSeverity} from '../analysis-utils';

/** Score bucket of a position (reinforce / hold / watch / review), "n/a" when not computable. */
@Component({
  selector: 'app-bucket-badge',
  imports: [Tag, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p-tag [severity]="severity()" [value]="('analysis.buckets.' + (bucket() ?? 'none')) | translate" />`,
})
export class BucketBadgeComponent {
  readonly bucket = input<AnalysisBucket | null | undefined>(null);
  protected readonly severity = computed(() => bucketSeverity(this.bucket()));
}
