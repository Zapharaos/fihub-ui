import {ChangeDetectionStrategy, Component, computed, inject, input} from '@angular/core';
import {PrivacyService} from '@shared/services/privacy.service';
import {DateGranularity} from '@shared/utils/date';
import {areaPath, buildLineChart, ChartGeometry, LineInput} from '@shared/utils/portfolio-charts';
import {ChartFormat, formatChartValue, axisLeftMargin} from './chart-format';
import {ChartDates} from './chart-dates';

const GEOMETRY: ChartGeometry = {width: 640, height: 220, left: 52, right: 12, top: 12, bottom: 26};

/** Lines on a shared time axis (prices, returns). */
@Component({
  selector: 'app-line-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-3">
      <svg [attr.viewBox]="'0 0 ' + geometry.width + ' ' + geometry.height" class="w-full h-auto" role="img" [attr.aria-label]="ariaLabel()">
        @for (tick of chart().ticks; track tick.y) {
          <line [attr.x1]="geometry.left" [attr.x2]="geometry.width - geometry.right" [attr.y1]="tick.y" [attr.y2]="tick.y"
                class="stroke-surface-200 dark:stroke-surface-800" stroke-width="1" />
          <text [attr.x]="geometry.left - 6" [attr.y]="tick.y + 3" text-anchor="end" class="fill-surface-500 text-[10px]">{{ fmt(tick.value) }}</text>
        }
        @if (chart().zeroY !== null) {
          <line [attr.x1]="geometry.left" [attr.x2]="geometry.width - geometry.right" [attr.y1]="chart().zeroY" [attr.y2]="chart().zeroY"
                class="stroke-surface-400" stroke-width="1" />
        }
        @if (area()) {
          @for (line of chart().lines; track line.key) {
            <path [attr.d]="fill(line.path)" [attr.fill]="line.color" fill-opacity="0.12" stroke="none" />
          }
        }
        @for (line of chart().lines; track line.key) {
          <path [attr.d]="line.path" fill="none" [attr.stroke]="line.color" stroke-width="2" stroke-linejoin="round"
                [attr.stroke-dasharray]="line.dashed ? '5 4' : null" />
        }
        @for (col of chart().columns; track col.index) {
          <rect [attr.x]="col.x" [attr.y]="geometry.top" [attr.width]="col.width" [attr.height]="geometry.height - geometry.top - geometry.bottom"
                fill="transparent" class="hover:fill-surface-500/10">
            <title>{{ tooltip(col.index) }}</title>
          </rect>
        }
        @for (label of chart().labels; track label.x) {
          <text [attr.x]="label.x" [attr.y]="geometry.height - 8" text-anchor="middle" class="fill-surface-500 text-[10px]">{{ dateFmt.axis(label.text, dates(), granularity()) }}</text>
        }
      </svg>
      @if (chart().lines.length > 1) {
        <ul class="flex flex-wrap gap-x-4 gap-y-1 m-0 p-0 list-none text-xs text-surface-500">
          @for (line of chart().lines; track line.key) {
            <li class="flex items-center gap-1.5">
              <span class="inline-block w-3 border-t-2" [class.border-dashed]="line.dashed" [style.border-color]="line.color"></span>{{ line.label }}
            </li>
          }
        </ul>
      }
    </div>
  `,
})
export class LineChartComponent {
  readonly dates = input.required<string[]>();
  readonly lines = input.required<LineInput[]>();
  readonly format = input<ChartFormat>('amount');
  readonly includeZero = input(false);
  readonly locale = input('en');
  readonly currency = input<string | undefined>();
  readonly ariaLabel = input('');
  /** Fills the area under the lines (down to zero when visible, else to the bottom of the plot). */
  readonly area = input(false);
  /** Granularity of the dates (guessed from their spacing when absent). */
  readonly granularity = input<DateGranularity | undefined>();

  private readonly privacy = inject(PrivacyService);
  protected readonly dateFmt = new ChartDates();
  /** Built once with the default margin to get the ticks, then with a left margin fitting their labels. */
  protected readonly layout = computed(() => {
    const base = buildLineChart(this.dates(), this.lines(), GEOMETRY, this.includeZero());
    const g: ChartGeometry = {...GEOMETRY, left: axisLeftMargin(base.ticks.map(t => this.fmt(t.value)))};
    return {g, chart: buildLineChart(this.dates(), this.lines(), g, this.includeZero())};
  });
  protected readonly chart = computed(() => this.layout().chart);
  protected get geometry(): ChartGeometry { return this.layout().g; }

  protected fill(path: string): string {
    const zero = this.chart().zeroY;
    return areaPath(path, zero ?? this.geometry.height - this.geometry.bottom);
  }

  protected tooltip(index: number): string {
    const head = this.dateFmt.full(this.dates()[index] ?? '', this.dates(), this.granularity());
    const values = this.lines().map(l => {
      const v = l.values[index];
      return v === null || v === undefined || !isFinite(v) ? '' : `${l.label} : ${this.fmt(v)}`;
    }).filter(s => s);
    return [head, ...values].join('\n');
  }

  protected fmt(value: number): string {
    if (this.format() === 'amount' && this.privacy.hideAmounts()) {
      return this.privacy.mask;
    }
    return formatChartValue(value, this.locale(), this.format(), this.currency());
  }
}
