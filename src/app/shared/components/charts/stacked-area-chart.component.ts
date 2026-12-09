import {ChangeDetectionStrategy, Component, computed, inject, input} from '@angular/core';
import {PrivacyService} from '@shared/services/privacy.service';
import {DateGranularity} from '@shared/utils/date';
import {buildStackedChart, ChartGeometry, StackInput} from '@shared/utils/portfolio-charts';
import {formatChartValue, axisLeftMargin} from './chart-format';
import {ChartDates} from './chart-dates';

const GEOMETRY: ChartGeometry = {width: 640, height: 240, left: 52, right: 12, top: 12, bottom: 26};

/** Stacked areas of value series (e.g. the portfolio value by account) on a shared time axis. */
@Component({
  selector: 'app-stacked-area-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-3">
      <svg [attr.viewBox]="'0 0 ' + geometry.width + ' ' + geometry.height" class="w-full h-auto" role="img" [attr.aria-label]="ariaLabel()">
        @for (tick of chart().ticks; track tick.y) {
          <line [attr.x1]="geometry.left" [attr.x2]="geometry.width - geometry.right" [attr.y1]="tick.y" [attr.y2]="tick.y"
                class="stroke-surface-200 dark:stroke-surface-800" stroke-width="1" />
          <text [attr.x]="geometry.left - 6" [attr.y]="tick.y + 3" text-anchor="end" class="fill-surface-500 text-[10px]">{{ fmt(tick.value) }}</text>
        }
        @for (layer of chart().areas; track layer.key) {
          <path [attr.d]="layer.area" [attr.fill]="layer.color" fill-opacity="0.18" />
          <path [attr.d]="layer.line" fill="none" [attr.stroke]="layer.color" stroke-width="1.5" stroke-linejoin="round" />
        }
        @for (col of chart().columns; track col.date; let i = $index) {
          <rect [attr.x]="col.x" [attr.y]="geometry.top" [attr.width]="col.width" [attr.height]="geometry.height - geometry.top - geometry.bottom"
                fill="transparent" class="hover:fill-surface-500/10">
            <title>{{ tooltip(i) }}</title>
          </rect>
        }
        @for (label of chart().labels; track label.x) {
          <text [attr.x]="label.x" [attr.y]="geometry.height - 8" text-anchor="middle" class="fill-surface-500 text-[10px]">{{ dateFmt.axis(label.text, chart().dates, granularity()) }}</text>
        }
      </svg>
      @if (chart().areas.length > 1) {
        <ul class="flex flex-wrap gap-x-4 gap-y-1 m-0 p-0 list-none text-xs text-surface-500">
          @for (layer of chart().areas; track layer.key) {
            <li class="flex items-center gap-1.5"><span class="inline-block size-2.5 rounded-sm" [style.background]="layer.color"></span>{{ layer.label }}</li>
          }
        </ul>
      }
    </div>
  `,
})
export class StackedAreaChartComponent {
  readonly series = input.required<StackInput[]>();
  readonly locale = input('en');
  readonly currency = input<string | undefined>();
  readonly ariaLabel = input('');
  /** Granularity of the dates (guessed from their spacing when absent). */
  readonly granularity = input<DateGranularity | undefined>();

  private readonly privacy = inject(PrivacyService);
  protected readonly dateFmt = new ChartDates();
  /** Built once with the default margin to get the ticks, then with a left margin fitting their labels. */
  protected readonly layout = computed(() => {
    const base = buildStackedChart(this.series(), GEOMETRY);
    const g: ChartGeometry = {...GEOMETRY, left: axisLeftMargin(base.ticks.map(t => this.fmt(t.value)))};
    return {g, chart: buildStackedChart(this.series(), g)};
  });
  protected readonly chart = computed(() => this.layout().chart);
  protected get geometry(): ChartGeometry { return this.layout().g; }

  /** Full date, total and value of each layer (when several) at a date. */
  protected tooltip(index: number): string {
    const c = this.chart();
    const lines = [`${this.dateFmt.full(c.dates[index], c.dates, this.granularity())} : ${this.fmt(c.columns[index].total)}`];
    if (c.areas.length > 1) {
      const series = this.series();
      series.forEach((s, si) => {
        const point = s.points.find(p => p.date === c.dates[index]);
        const v = parseFloat(point?.value ?? '');
        if (isFinite(v) && v !== 0) {
          lines.push(`${c.areas[si].label} : ${this.fmt(v)}`);
        }
      });
    }
    return lines.join('\n');
  }

  protected fmt(value: number): string {
    return this.privacy.hideAmounts() ? this.privacy.mask : formatChartValue(value, this.locale(), 'amount', this.currency());
  }
}
