import {ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, signal, viewChild} from '@angular/core';
import {PrivacyService} from '@shared/services/privacy.service';
import {BarInput, buildBarChart, ChartGeometry, SERIES_COLORS} from '@shared/utils/portfolio-charts';
import {DateGranularity} from '@shared/utils/date';
import {axisLeftMargin, formatChartValue} from './chart-format';
import {ChartDates} from './chart-dates';
import {responsiveGeometry} from './chart-size';

const GEOMETRY: ChartGeometry = {width: 640, height: 200, left: 52, right: 12, top: 12, bottom: 26};

/** Stacked bars (e.g. the monthly income: dividends, interest, staking). */
@Component({
  selector: 'app-bar-chart',
  host: {class: 'flex flex-col flex-1'},
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-3 flex-1">
      <div #plot class="relative flex-1" [style.min-height.px]="minHeight">
      <svg [attr.viewBox]="'0 0 ' + geometry.width + ' ' + geometry.height" class="absolute inset-0 w-full h-full" role="img" [attr.aria-label]="ariaLabel()"
           (mouseleave)="hoverIndex.set(null)">
        @for (tick of chart().ticks; track tick.y) {
          <line [attr.x1]="geometry.left" [attr.x2]="geometry.width - geometry.right" [attr.y1]="tick.y" [attr.y2]="tick.y"
                class="stroke-surface-200 dark:stroke-surface-800" stroke-width="1" />
          <text [attr.x]="geometry.left - 6" [attr.y]="tick.y + 3" text-anchor="end" class="fill-surface-500 text-[10px]">{{ fmt(tick.value) }}</text>
        }
        @for (bar of chart().bars; track bar.label; let i = $index) {
          <g [attr.opacity]="hoverIndex() !== null && hoverIndex() !== i ? 0.45 : 1">
            @for (segment of bar.segments; track $index) {
              <rect [attr.x]="bar.x" [attr.y]="segment.y" [attr.width]="bar.width" [attr.height]="segment.height" [attr.fill]="segment.color" rx="1.5" />
            }
          </g>
        }
        @for (slot of slots(); track $index; let i = $index) {
          <rect [attr.x]="slot.x" [attr.y]="geometry.top" [attr.width]="slot.width" [attr.height]="geometry.height - geometry.top - geometry.bottom"
                fill="transparent" [class.fill-surface-500/10]="hoverIndex() === i" (mouseenter)="hoverIndex.set(i)" (touchstart)="hoverIndex.set(i)" />
        }
        @for (label of chart().labels; track label.x) {
          <text [attr.x]="label.x" [attr.y]="geometry.height - 8" text-anchor="middle" class="fill-surface-500 text-[10px]">{{ dateFmt.axis(label.text, labels(), granularity()) }}</text>
        }
      </svg>
      @if (hovered(); as h) {
        <div class="pointer-events-none absolute top-0 z-10 rounded-md border border-surface-200 dark:border-surface-700 bg-surface-0/95 dark:bg-surface-900/95 shadow-md px-2.5 py-1.5 text-xs whitespace-pre leading-relaxed"
             [style.left.%]="h.left" [style.transform]="h.left > 60 ? 'translateX(calc(-100% - 10px))' : 'translateX(10px)'">{{ h.text }}</div>
      }
      </div>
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
  /** Drawing size, following the box (the default height is its minimum). */
  private readonly plot = viewChild<ElementRef<HTMLElement>>('plot');
  protected readonly base = responsiveGeometry(GEOMETRY, this.plot);
  protected readonly minHeight = GEOMETRY.height;
  /** Labels of the bars (months "YYYY-MM": formatted as dates, any other text is kept). */
  protected readonly labels = computed(() => this.rows().map(r => r.label));
  /** Built once with the default margin to get the ticks, then with a left margin fitting their labels. */
  protected readonly layout = computed(() => {
    const base = buildBarChart(this.rows(), this.colors(), this.base());
    const g: ChartGeometry = {...this.base(), left: axisLeftMargin(base.ticks.map(t => this.fmt(t.value)))};
    return {g, chart: buildBarChart(this.rows(), this.colors(), g)};
  });
  protected readonly chart = computed(() => this.layout().chart);
  protected get geometry(): ChartGeometry { return this.layout().g; }

  /** Hover zones: one full-height slot per bar. */
  protected readonly slots = computed(() => {
    const bars = this.chart().bars;
    const g = this.geometry;
    const slot = bars.length ? (g.width - g.left - g.right) / bars.length : 0;
    return bars.map((_, i) => ({x: g.left + slot * i, width: slot}));
  });
  /** Index of the bar under the pointer (null: none). */
  protected readonly hoverIndex = signal<number | null>(null);
  /** Tooltip of the hovered bar: label, total and each non-zero part. */
  protected readonly hovered = computed(() => {
    const i = this.hoverIndex();
    const bar = i === null ? undefined : this.chart().bars[i];
    if (!bar || i === null) {
      return null;
    }
    const lines = [`${this.dateFmt.full(bar.label, this.labels(), this.granularity())} : ${this.fmt(bar.total)}`];
    this.rows()[i]?.parts.forEach((v, pi) => {
      if (v > 0 && this.legends()[pi]) {
        lines.push(`${this.legends()[pi]} : ${this.fmt(v)}`);
      }
    });
    const slot = this.slots()[i];
    return {text: lines.join('\n'), left: ((slot.x + slot.width / 2) / this.geometry.width) * 100};
  });

  protected fmt(value: number): string {
    if (this.format() === 'count') {
      return formatChartValue(value, this.locale(), 'count');
    }
    return this.privacy.hideAmounts() ? this.privacy.mask : formatChartValue(value, this.locale(), 'amount', this.currency());
  }
}
