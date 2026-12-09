import {ChangeDetectionStrategy, Component, computed, inject, input} from '@angular/core';
import {PrivacyService} from '@shared/services/privacy.service';
import {BarInput, buildBarChart, ChartGeometry, SERIES_COLORS} from '@shared/utils/portfolio-charts';
import {DateGranularity} from '@shared/utils/date';
import {axisLeftMargin, formatChartValue} from './chart-format';
import {ChartDates} from './chart-dates';

const GEOMETRY: ChartGeometry = {width: 640, height: 200, left: 52, right: 12, top: 12, bottom: 26};

/** Stacked bars (e.g. the monthly income: dividends, interest, staking). */
@Component({
  selector: 'app-bar-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-3">
      <svg [attr.viewBox]="'0 0 ' + geometry.width + ' ' + geometry.height" class="w-full h-auto" role="img" [attr.aria-label]="ariaLabel()">
        @for (tick of chart().ticks; track tick.y) {
          <line [attr.x1]="geometry.left" [attr.x2]="geometry.width - geometry.right" [attr.y1]="tick.y" [attr.y2]="tick.y"
                class="stroke-surface-200 dark:stroke-surface-800" stroke-width="1" />
          <text [attr.x]="geometry.left - 6" [attr.y]="tick.y + 3" text-anchor="end" class="fill-surface-500 text-[10px]">{{ fmt(tick.value) }}</text>
        }
        @for (bar of chart().bars; track bar.label) {
          <g>
            <title>{{ dateFmt.full(bar.label, labels(), granularity()) }} : {{ fmt(bar.total) }}</title>
            @for (segment of bar.segments; track $index) {
              <rect [attr.x]="bar.x" [attr.y]="segment.y" [attr.width]="bar.width" [attr.height]="segment.height" [attr.fill]="segment.color" rx="1.5" />
            }
          </g>
        }
        @for (label of chart().labels; track label.x) {
          <text [attr.x]="label.x" [attr.y]="geometry.height - 8" text-anchor="middle" class="fill-surface-500 text-[10px]">{{ dateFmt.axis(label.text, labels(), granularity()) }}</text>
        }
      </svg>
      <ul class="flex flex-wrap gap-x-4 gap-y-1 m-0 p-0 list-none text-xs text-surface-500">
        @for (legend of legends(); track $index) {
          <li class="flex items-center gap-1.5"><span class="inline-block size-2.5 rounded-sm" [style.background]="colors()[$index]"></span>{{ legend }}</li>
        }
      </ul>
    </div>
  `,
})
export class BarChartComponent {
  readonly rows = input.required<BarInput[]>();
  /** Labels of the stacked parts. */
  readonly legends = input<string[]>([]);
  readonly colors = input<string[]>(SERIES_COLORS);
  readonly locale = input('en');
  readonly currency = input<string | undefined>();
  readonly ariaLabel = input('');
  /** Granularity of date labels (guessed when absent; non-date labels are kept as is). */
  readonly granularity = input<DateGranularity | undefined>();
  /** `count`: plain numbers (not masked by the privacy mode). */
  readonly format = input<'amount' | 'count'>('amount');

  private readonly privacy = inject(PrivacyService);
  protected readonly dateFmt = new ChartDates();
  /** Labels of the bars (months "YYYY-MM": formatted as dates, any other text is kept). */
  protected readonly labels = computed(() => this.rows().map(r => r.label));
  /** Built once with the default margin to get the ticks, then with a left margin fitting their labels. */
  protected readonly layout = computed(() => {
    const base = buildBarChart(this.rows(), this.colors(), GEOMETRY);
    const g: ChartGeometry = {...GEOMETRY, left: axisLeftMargin(base.ticks.map(t => this.fmt(t.value)))};
    return {g, chart: buildBarChart(this.rows(), this.colors(), g)};
  });
  protected readonly chart = computed(() => this.layout().chart);
  protected get geometry(): ChartGeometry { return this.layout().g; }

  protected fmt(value: number): string {
    if (this.format() === 'count') {
      return formatChartValue(value, this.locale(), 'count');
    }
    return this.privacy.hideAmounts() ? this.privacy.mask : formatChartValue(value, this.locale(), 'amount', this.currency());
  }
}
