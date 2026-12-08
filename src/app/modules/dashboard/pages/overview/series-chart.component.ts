import {ChangeDetectionStrategy, Component, computed, input} from '@angular/core';
import {TranslatePipe} from '@ngx-translate/core';
import {ModelsTransactionStatsPoint} from '@core/api';
import {buildSeriesChart, SeriesGeometry} from './chart-utils';

const GEOMETRY: SeriesGeometry = {width: 640, height: 240, left: 48, right: 12, top: 12, bottom: 26};

/** Monthly chart (no external chart library): bars = net flow of the month, lines = cost basis and cumulative net invested. */
@Component({
  selector: 'app-series-chart',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-3">
      <svg [attr.viewBox]="'0 0 ' + geometry.width + ' ' + geometry.height" class="w-full h-auto" role="img"
           [attr.aria-label]="'dashboard.series.aria' | translate">
        @for (tick of chart().ticks; track tick.y) {
          <line [attr.x1]="geometry.left" [attr.x2]="geometry.width - geometry.right" [attr.y1]="tick.y" [attr.y2]="tick.y"
                class="stroke-surface-200 dark:stroke-surface-800" stroke-width="1" />
          <text [attr.x]="geometry.left - 6" [attr.y]="tick.y + 3" text-anchor="end" class="fill-surface-500 text-[10px]">{{ compact(tick.value) }}</text>
        }
        <line [attr.x1]="geometry.left" [attr.x2]="geometry.width - geometry.right" [attr.y1]="chart().zeroY" [attr.y2]="chart().zeroY"
              class="stroke-surface-400" stroke-width="1" />

        @for (bar of chart().bars; track bar.month) {
          <rect [attr.x]="bar.x" [attr.y]="bar.y" [attr.width]="bar.width" [attr.height]="bar.height" rx="2"
                [class]="bar.negative ? 'fill-red-500/60' : 'fill-primary-500/40'">
            <title>{{ bar.month }} : {{ compact(bar.value) }}</title>
          </rect>
        }

        <path [attr.d]="chart().netInvestedPath" fill="none" class="stroke-amber-500" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round" />
        <path [attr.d]="chart().costBasisPath" fill="none" class="stroke-primary-500" stroke-width="2" stroke-linejoin="round" />
        @for (point of chart().points; track point.month) {
          <circle [attr.cx]="point.x" [attr.cy]="point.costBasisY" r="3" class="fill-primary-500" />
        }

        @for (label of chart().labels; track label.month) {
          <text [attr.x]="label.x" [attr.y]="geometry.height - 8" text-anchor="middle" class="fill-surface-500 text-[10px]">{{ label.month }}</text>
        }
      </svg>
      <ul class="flex flex-wrap gap-x-4 gap-y-1 m-0 p-0 list-none text-xs text-surface-500">
        <li class="flex items-center gap-1.5"><span class="inline-block size-2.5 rounded-sm bg-primary-500/40"></span>{{ 'dashboard.series.monthly-flow' | translate }}</li>
        <li class="flex items-center gap-1.5"><span class="inline-block w-3 h-0.5 bg-primary-500"></span>{{ 'dashboard.series.cost-basis' | translate }}</li>
        <li class="flex items-center gap-1.5"><span class="inline-block w-3 border-t-2 border-dashed border-amber-500"></span>{{ 'dashboard.series.cumulative-net' | translate }}</li>
      </ul>
    </div>
  `,
})
export class SeriesChartComponent {
  readonly series = input.required<ModelsTransactionStatsPoint[]>();
  readonly locale = input('en');

  protected readonly geometry = GEOMETRY;
  protected readonly chart = computed(() => buildSeriesChart(this.series(), GEOMETRY));

  protected compact(value: number): string {
    return new Intl.NumberFormat(this.locale(), {notation: 'compact', maximumFractionDigits: 1}).format(value);
  }
}
