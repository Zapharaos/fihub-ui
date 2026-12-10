import {ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, signal, viewChild} from '@angular/core';
import {PrivacyService} from '@shared/services/privacy.service';
import {DateGranularity} from '@shared/utils/date';
import {areaPath, buildLineChart, ChartGeometry, LineInput} from '@shared/utils/portfolio-charts';
import {ChartFormat, formatChartValue, axisLeftMargin} from './chart-format';
import {ChartDates} from './chart-dates';
import {responsiveGeometry} from './chart-size';

const GEOMETRY: ChartGeometry = {width: 640, height: 220, left: 52, right: 12, top: 12, bottom: 26};

/** Lines on a shared time axis (prices, returns). */
@Component({
  selector: 'app-line-chart',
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
        @if (hoverIndex() !== null) {
          @let hx = colCenter(hoverIndex()!);
          <line [attr.x1]="hx" [attr.x2]="hx" [attr.y1]="geometry.top" [attr.y2]="geometry.height - geometry.bottom"
                class="stroke-surface-400" stroke-width="1" stroke-dasharray="3 3" />
          @for (line of chart().lines; track line.key) {
            @if (line.ys[hoverIndex()!] !== null) {
              <circle [attr.cx]="hx" [attr.cy]="line.ys[hoverIndex()!]" r="4" [attr.fill]="line.color" class="stroke-surface-0 dark:stroke-surface-900" stroke-width="2" />
            }
          }
        }
        @for (col of chart().columns; track col.index) {
          <rect [attr.x]="col.x" [attr.y]="geometry.top" [attr.width]="col.width" [attr.height]="geometry.height - geometry.top - geometry.bottom"
                fill="transparent" (mouseenter)="hoverIndex.set(col.index)" (touchstart)="hoverIndex.set(col.index)" />
        }
        @for (label of chart().labels; track label.x) {
          <text [attr.x]="label.x" [attr.y]="geometry.height - 8" text-anchor="middle" class="fill-surface-500 text-[10px]">{{ dateFmt.axis(label.text, dates(), granularity()) }}</text>
        }
      </svg>
      @if (hovered(); as h) {
        <div class="pointer-events-none absolute top-0 z-10 rounded-md border border-surface-200 dark:border-surface-700 bg-surface-0/95 dark:bg-surface-900/95 shadow-md px-2.5 py-1.5 text-xs whitespace-pre leading-relaxed"
             [style.left.%]="h.left" [style.transform]="h.left > 60 ? 'translateX(calc(-100% - 10px))' : 'translateX(10px)'">{{ h.text }}</div>
      }
      </div>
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
  /** Drawing size, following the box (the default height is its minimum). */
  private readonly plot = viewChild<ElementRef<HTMLElement>>('plot');
  protected readonly base = responsiveGeometry(GEOMETRY, this.plot);
  protected readonly minHeight = GEOMETRY.height;
  /** Built once with the default margin to get the ticks, then with a left margin fitting their labels. */
  protected readonly layout = computed(() => {
    const base = buildLineChart(this.dates(), this.lines(), this.base(), this.includeZero());
    const g: ChartGeometry = {...this.base(), left: axisLeftMargin(base.ticks.map(t => this.fmt(t.value)))};
    return {g, chart: buildLineChart(this.dates(), this.lines(), g, this.includeZero())};
  });
  protected readonly chart = computed(() => this.layout().chart);
  protected get geometry(): ChartGeometry { return this.layout().g; }

  protected fill(path: string): string {
    const zero = this.chart().zeroY;
    return areaPath(path, zero ?? this.geometry.height - this.geometry.bottom);
  }

  /** Index of the date under the pointer (null: none). */
  protected readonly hoverIndex = signal<number | null>(null);
  /** Tooltip of the hovered date: its text and its position (% of the width). */
  protected readonly hovered = computed(() => {
    const i = this.hoverIndex();
    return i === null ? null : {text: this.tooltip(i), left: (this.colCenter(i) / this.geometry.width) * 100};
  });

  protected colCenter(index: number): number {
    const col = this.chart().columns[index];
    return col ? col.x + col.width / 2 : 0;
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
