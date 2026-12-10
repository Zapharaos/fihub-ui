import {ChangeDetectionStrategy, Component, computed, inject, input, model} from '@angular/core';
import {DecimalPipe} from '@angular/common';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {Dialog} from 'primeng/dialog';
import {ProgressBar} from 'primeng/progressbar';
import {PositionAnalysis} from '../analysis-api.service';
import {BUCKET_THRESHOLDS, componentProgress, formatComponentValue, scoreComponentKeys} from '../analysis-utils';
import {BucketBadgeComponent} from './bucket-badge.component';

/** Explains the score of a position: components (points / max), raw values, linked signals, how the score works. */
@Component({
  selector: 'app-score-dialog',
  imports: [DecimalPipe, TranslatePipe, Dialog, ProgressBar, BucketBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-dialog [visible]="visible()" (visibleChange)="visible.set($event)" [modal]="true" [draggable]="false" [dismissableMask]="true"
              [style]="{width: '40rem'}" [breakpoints]="{'640px': '95vw'}"
              header="{{ 'analysis.score.dialog-title' | translate: {symbol: position()?.symbol ?? ''} }}">
      @if (position(); as p) {
        <div class="flex flex-col gap-5">
          <div class="flex items-center gap-3">
            <span class="text-3xl font-semibold">{{ p.score ?? '—' }}</span><span class="text-surface-500">/ 100</span>
            <app-bucket-badge [bucket]="p.bucket" />
          </div>

          @if (components().length) {
            <ul class="flex flex-col gap-4 m-0 p-0 list-none">
              @for (c of components(); track c.key) {
                <li class="flex flex-col gap-1">
                  <div class="flex items-baseline justify-between gap-2">
                    <span class="font-medium text-sm">{{ c.keys.known ? (c.keys.title | translate) : c.key }}</span>
                    <span class="text-sm tabular-nums">{{ (c.points ?? 0) | number: '1.0-1' }} / {{ (c.max_points ?? 0) | number: '1.0-1' }}</span>
                  </div>
                  <p-progressbar [value]="c.progress" [showValue]="false" styleClass="!h-1.5" />
                  <span class="text-xs text-surface-500">
                    {{ c.keys.description | translate }}
                    @if (c.valueLabel) { · {{ 'analysis.score.raw-value' | translate }} {{ c.valueLabel }} } @else { · {{ 'analysis.score.neutral' | translate }} }
                  </span>
                  @if (c.detail_key) { <span class="text-xs text-surface-500">{{ c.detail_key | translate }}</span> }
                </li>
              }
            </ul>
          } @else {
            <p class="text-sm text-surface-500 m-0">{{ 'analysis.score.no-breakdown' | translate }}</p>
          }

          @if (p.score_reasons?.length) {
            <section class="flex flex-col gap-1">
              <h3 class="text-sm font-semibold m-0">{{ 'analysis.score.reasons' | translate }}</h3>
              <ul class="m-0 pl-5 text-sm">
                @for (r of p.score_reasons; track r) { <li>{{ 'analysis.rules.' + r | translate }}</li> }
              </ul>
            </section>
          }

          <section class="rounded-lg bg-surface-50 dark:bg-surface-900 p-3 flex flex-col gap-1 text-xs text-surface-600 dark:text-surface-300">
            <h3 class="text-sm font-semibold m-0">{{ 'analysis.score.how.title' | translate }}</h3>
            <p class="m-0">{{ 'analysis.score.how.description' | translate }}</p>
            <p class="m-0">{{ 'analysis.score.how.buckets' | translate: thresholds }}</p>
            <p class="m-0">{{ 'analysis.disclaimer' | translate }}</p>
          </section>
        </div>
      }
    </p-dialog>
  `,
})
export class ScoreDialogComponent {
  readonly visible = model(false);
  readonly position = input<PositionAnalysis | null>(null);
  protected readonly thresholds = BUCKET_THRESHOLDS;
  private readonly translate = inject(TranslateService);
  protected readonly components = computed(() => (this.position()?.score_breakdown ?? []).map((c, i) => ({
    ...c, key: c.key ?? `#${i}`, keys: scoreComponentKeys(c.key), progress: componentProgress(c.points, c.max_points),
    valueLabel: formatComponentValue(c.key, c.value, this.translate.getCurrentLang() || 'en'),
  })));
}
