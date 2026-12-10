import {ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, signal, viewChild} from '@angular/core';
import {PrivacyService} from '@shared/services/privacy.service';
import {DateGranularity} from '@shared/utils/date';
import {buildStackedChart, ChartGeometry, StackInput} from '@shared/utils/portfolio-charts';
import {formatChartValue, axisLeftMargin} from './chart-format';
import {ChartDates} from './chart-dates';
import {responsiveGeometry} from './chart-size';

const GEOMETRY: ChartGeometry = {width: 640, height: 240, left: 52, right: 12, top: 12, bottom: 26};

/** Stacked areas of value series (e.g. the portfolio value by account) on a shared time axis. */
@Component({
  selector: 'app-stacked-area-chart',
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
        @for (layer of chart().areas; track layer.key) {
          <path [attr.d]="layer.area" [attr.fill]="layer.color" fill-opacity="0.18" />
          <path [attr.d]="layer.line" fill="none" [attr.stroke]="layer.color" stroke-width="1.5" stroke-linejoin="round" />
        }
        @if (hoverIndex() !== null) {
          @let hx = colCenter(hoverIndex()!);
          <line [attr.x1]="hx" [attr.x2]="hx" [attr.y1]="geometry.top" [attr.y2]="geometry.height - geometry.bottom"
                class="stroke-surface-400" stroke-width="1" stroke-dasharray="3 3" />
        }
        @for (col of chart().columns; track col.date; let i = $index) {
          <rect [attr.x]="col.x" [attr.y]="geometry.top" [attr.width]="col.width" [attr.height]="geometry.height - geometry.top - geometry.bottom"
                fill="transparent" (mouseenter)="hoverIndex.set(i)" (touchstart)="hoverIndex.set(i)" />
        }
        @for (label of chart().labels; track label.x) {
          <text [attr.x]="label.x" [attr.y]="geometry.height - 8" text-anchor="middle" class="fill-surface-500 text-[10px]">{{ dateFmt.axis(label.text, chart().dates, granularity()) }}</text>
        }
      </svg>
      @if (hovered(); as h) {
        <div class="pointer-events-none absolute top-0 z-10 rounded-md border border-surface-200 dark:border-surface-700 bg-surface-0/95 dark:bg-surface-900/95 shadow-md px-2.5 py-1.5 text-xs whitespace-pre leading-relaxed"
             [style.left.%]="h.left" [style.transform]="h.left > 60 ? 'translateX(calc(-100% - 10px))' : 'translateX(10px)'">{{ h.text }}</div>
      }
      </div>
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
  /** Series shown before the smallest (by last value) are summed into "Others". */
  readonly maxSeries = input(6);
  readonly otherLabel = input('Others');
  /** The series drawn: the largest ones, the rest summed into one "Others" layer. */
  protected readonly shown = computed(() => limitSeries(this.series(), this.maxSeries(), this.otherLabel()));
  readonly locale = input('en');
  readonly currency = input<string | undefined>();
  readonly ariaLabel = input('');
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
    const base = buildStackedChart(this.shown(), this.base());
    const g: ChartGeometry = {...this.base(), left: axisLeftMargin(base.ticks.map(t => this.fmt(t.value)))};
    return {g, chart: buildStackedChart(this.shown(), g)};
  });
  protected readonly chart = computed(() => this.layout().chart);
  protected get geometry(): ChartGeometry { return this.layout().g; }

  /** Index of the date under the pointer (null: none). */
  protected readonly hoverIndex = signal<number | null>(null);
  protected readonly hovered = computed(() => {
    const i = this.hoverIndex();
    return i === null ? null : {text: this.tooltip(i), left: (this.colCenter(i) / this.geometry.width) * 100};
  });

  protected colCenter(index: number): number {
    const col = this.chart().columns[index];
    return col ? col.x + col.width / 2 : 0;
  }

  /** Full date, total and value of each layer (when several) at a date. */
  protected tooltip(index: number): string {
    const c = this.chart();
    const lines = [`${this.dateFmt.full(c.dates[index], c.dates, this.granularity())} : ${this.fmt(c.columns[index].total)}`];
    if (c.areas.length > 1) {
      const series = this.shown();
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

/** Keeps the `max` largest series (by last value) and sums the others into one "Others" series. */
export function limitSeries(series: StackInput[], max: number, otherLabel: string): StackInput[] {
  if (series.length <= max + 1) {
    return series;
  }
  const last = (s: StackInput) => {
    const points = s.points.filter(p => p.date);
    return parseFloat(points[points.length - 1]?.value ?? '') || 0;
  };
  const sorted = [...series].sort((a, b) => last(b) - last(a));
  const kept = sorted.slice(0, max);
  const sums = new Map<string, number>();
  for (const s of sorted.slice(max)) {
    for (const p of s.points) {
      if (p.date) {
        sums.set(p.date, (sums.get(p.date) ?? 0) + (parseFloat(p.value ?? '') || 0));
      }
    }
  }
  const points = [...sums].sort(([a], [b]) => a.localeCompare(b)).map(([date, value]) => ({date, value: String(value)}));
  return [...kept, {key: '__other__', label: otherLabel, points}];
}

