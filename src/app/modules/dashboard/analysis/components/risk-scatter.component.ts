import {ChangeDetectionStrategy, Component, computed, input, signal} from '@angular/core';
import {niceScale} from '@shared/utils/portfolio-charts';
import {formatPercent} from '@shared/utils/portfolio';
import {AnalysisBucket} from '../analysis-api.service';

export interface ScatterPoint {
  id: string;
  label: string;
  x: number;
  y: number;
  size: number;
  bucket?: AnalysisBucket | null;
  /** Hover card: a title line then label / value rows (already translated and formatted). */
  tooltip?: {title: string; subtitle?: string; rows: {label: string; value: string}[]};
}

const BUCKET_COLORS: Record<string, string> = {
  reinforce: 'var(--p-green-500, #22c55e)',
  hold: 'var(--p-sky-500, #0ea5e9)',
  watch: 'var(--p-amber-500, #f59e0b)',
  review: 'var(--p-red-500, #ef4444)',
};

/** Risk / return bubble chart: x = volatility, y = TWR, bubble area = weight (fractions). */
@Component({
  selector: 'app-risk-scatter',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative" (mouseleave)="hovered.set(null)">
    <svg [attr.viewBox]="'0 0 ' + W + ' ' + H" class="w-full h-auto" role="img" [attr.aria-label]="ariaLabel()">
      @for (t of chart().yTicks; track t.v) {
        <line [attr.x1]="P" [attr.x2]="W - 10" [attr.y1]="t.pos" [attr.y2]="t.pos" class="stroke-surface-200 dark:stroke-surface-700" stroke-dasharray="2 3" />
        <text [attr.x]="P - 6" [attr.y]="t.pos + 3" text-anchor="end" class="fill-surface-500 text-[10px]">{{ t.label }}</text>
      }
      @for (t of chart().xTicks; track t.v) {
        <text [attr.x]="t.pos" [attr.y]="H - P + 16" text-anchor="middle" class="fill-surface-500 text-[10px]">{{ t.label }}</text>
      }
      <line [attr.x1]="P" [attr.x2]="W - 10" [attr.y1]="chart().zeroY" [attr.y2]="chart().zeroY" class="stroke-surface-400" />
      <text [attr.x]="W - 10" [attr.y]="H - 4" text-anchor="end" class="fill-surface-500 text-[10px]">{{ xLabel() }}</text>
      <text x="4" y="10" class="fill-surface-500 text-[10px]">{{ yLabel() }}</text>
      @for (p of chart().points; track p.id) {
        <g>
          <circle [attr.cx]="p.cx" [attr.cy]="p.cy" [attr.r]="p.r" [attr.fill]="p.color" [attr.fill-opacity]="hovered()?.id === p.id ? 0.75 : 0.45"
                  [attr.stroke]="p.color" class="cursor-pointer" tabindex="0" [attr.aria-label]="p.title"
                  (mouseenter)="hovered.set(p)" (focus)="hovered.set(p)" (blur)="hovered.set(null)" />
          <text [attr.x]="p.cx" [attr.y]="p.cy - p.r - 3" text-anchor="middle" class="fill-surface-700 dark:fill-surface-200 text-[10px]">{{ p.label }}</text>
        </g>
      }
    </svg>
    @if (hovered(); as h) {
      <div class="absolute z-10 pointer-events-none rounded-lg border border-surface-200 dark:border-surface-700 bg-surface-0 dark:bg-surface-900 shadow-lg p-3 text-xs min-w-52 max-w-72"
           [style.left.%]="h.leftPct" [style.top.%]="h.topPct" [style.transform]="h.transform" role="tooltip">
        @if (h.tooltip; as t) {
          <div class="font-semibold text-sm">{{ t.title }}</div>
          @if (t.subtitle) { <div class="text-surface-500 truncate mb-2">{{ t.subtitle }}</div> }
          <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 m-0">
            @for (r of t.rows; track r.label) {
              <dt class="text-surface-500">{{ r.label }}</dt><dd class="m-0 text-right tabular-nums">{{ r.value }}</dd>
            }
          </dl>
        } @else {
          {{ h.title }}
        }
      </div>
    }
    </div>
  `,
})
export class RiskScatterComponent {
  protected readonly hovered = signal<{id: string; title: string; tooltip?: ScatterPoint['tooltip']; leftPct: number; topPct: number; transform: string} | null>(null);
  readonly points = input.required<ScatterPoint[]>();
  readonly locale = input('en');
  readonly ariaLabel = input('');
  readonly xLabel = input('');
  readonly yLabel = input('');

  protected readonly W = 640;
  protected readonly H = 360;
  protected readonly P = 44;

  protected readonly chart = computed(() => {
    const pts = this.points().filter(p => Number.isFinite(p.x) && Number.isFinite(p.y));
    const xs = niceScale(0, Math.max(0.05, ...pts.map(p => p.x)));
    const ys = niceScale(Math.min(0, ...pts.map(p => p.y)), Math.max(0.01, ...pts.map(p => p.y)));
    const sx = (v: number) => this.P + (v - xs.min) / ((xs.max - xs.min) || 1) * (this.W - this.P - 10);
    const sy = (v: number) => this.H - this.P - (v - ys.min) / ((ys.max - ys.min) || 1) * (this.H - this.P - 16);
    const maxSize = Math.max(...pts.map(p => p.size), 0.0001);
    const fmt = (v: number) => formatPercent(v, this.locale(), 'ratio', 0);
    return {
      xTicks: xs.ticks.map(v => ({v, pos: sx(v), label: fmt(v)})),
      yTicks: ys.ticks.map(v => ({v, pos: sy(v), label: fmt(v)})),
      zeroY: sy(0),
      points: pts.map(p => ({
        id: p.id, label: p.label, cx: sx(p.x), cy: sy(p.y),
        r: 4 + Math.sqrt(Math.max(p.size, 0) / maxSize) * 18,
        color: BUCKET_COLORS[p.bucket ?? ''] ?? 'var(--p-surface-500, #64748b)',
        tooltip: p.tooltip,
        leftPct: sx(p.x) / this.W * 100,
        topPct: sy(p.y) / this.H * 100,
        // keep the card inside the chart: left / right of the bubble, above / below
        transform: `translate(${sx(p.x) > this.W / 2 ? 'calc(-100% - 12px)' : '12px'}, ${sy(p.y) > this.H / 2 ? 'calc(-100% + 8px)' : '-8px'})`,
        title: `${p.label}: σ ${fmt(p.x)} · TWR ${formatPercent(p.y, this.locale(), 'ratio', 1)} · ${formatPercent(p.size, this.locale(), 'ratio', 1)}`,
      })),
    };
  });
}
