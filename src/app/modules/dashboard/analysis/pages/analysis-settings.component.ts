import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {TranslatePipe} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {InputNumber} from 'primeng/inputnumber';
import {InputText} from 'primeng/inputtext';
import {Message} from 'primeng/message';
import {Select} from 'primeng/select';
import {TableModule} from 'primeng/table';
import {ToggleSwitch} from 'primeng/toggleswitch';
import {catchError, forkJoin, of} from 'rxjs';
import {NotificationService} from '@shared/services/notification.service';
import {PercentValuePipe} from '@shared/pipes/percent-value.pipe';
import {
  AllocationTarget,
  AnalysisApiService,
  AnalysisBenchmarkOverride,
  AnalysisBenchmarksReport,
  analysisErrorKey,
  AnalysisSettings,
  BenchmarkRef,
  invalidTargetDimensions,
  PositionAnalysis,
  TargetDimension,
  targetSums,
} from '../analysis-api.service';
import {AnalysisScopeService} from '../analysis-utils';

/** Threshold fields (fractions), displayed as percentages. */
export const THRESHOLD_FIELDS = ['underperf_threshold', 'overweight_threshold', 'drawdown_threshold', 'outperf_threshold', 'idle_cash_threshold'] as const;
export const TARGET_DIMENSIONS: TargetDimension[] = ['asset_type', 'country', 'currency', 'asset'];

/** Target row being edited: the target in percent (0-100). */
interface TargetRow {
  dimension: TargetDimension;
  key: string;
  percent: number | null;
}

const DEFAULT_SETTINGS: Required<AnalysisSettings> = {
  underperf_threshold: 0.10, overweight_threshold: 0.15, drawdown_threshold: 0.30, duplicate_correlation: 0.95,
  outperf_threshold: 0.15, idle_cash_threshold: 0.05, notify_critical: true,
};

/** Analysis settings: signal thresholds, allocation targets per dimension (sum ≤ 100 %), benchmark override per asset. */
@Component({
  selector: 'app-analysis-settings',
  imports: [FormsModule, TranslatePipe, Button, InputNumber, InputText, Message, Select, TableModule, ToggleSwitch, PercentValuePipe],
  templateUrl: './analysis-settings.component.html',
})
export class AnalysisSettingsComponent implements OnInit {
  private readonly api = inject(AnalysisApiService);
  private readonly scope = inject(AnalysisScopeService);
  private readonly notificationService = inject(NotificationService);

  protected readonly thresholdFields = THRESHOLD_FIELDS;
  protected readonly dimensionOptions = TARGET_DIMENSIONS.map(d => ({value: d, label: `analysis.dimensions.${d}`}));

  protected readonly loading = signal(true);
  protected readonly savingSettings = signal(false);
  protected readonly savingTargets = signal(false);

  /** Settings with the thresholds in percent for the inputs. */
  protected percents: Record<string, number> = {};
  protected duplicateCorrelation = DEFAULT_SETTINGS.duplicate_correlation;
  protected notifyCritical = true;

  protected readonly targets = signal<TargetRow[]>([]);
  protected readonly positions = signal<PositionAnalysis[]>([]);
  protected readonly benchmarks = signal<BenchmarkRef[]>([]);
  protected readonly overrides = signal<Record<string, string | null>>({});

  protected readonly assetOptions = computed(() => this.positions().map(p => ({value: p.asset_id, label: `${p.symbol} · ${p.name}`})));
  protected readonly benchmarkOptions = computed(() => [
    {value: null as string | null, label: 'analysis.benchmarks.default'},
    ...this.benchmarks().map(b => ({value: b.asset_id as string | null, label: `${b.symbol} · ${b.name}`})),
  ]);
  /** Targets as API fractions. */
  protected readonly targetItems = computed<AllocationTarget[]>(() => toTargets(this.targets()));
  protected readonly sums = computed(() => targetSums(this.targetItems()));
  protected readonly invalidDimensions = computed(() => invalidTargetDimensions(this.targetItems()));
  protected readonly hasIncompleteRows = computed(() => this.targets().some(t => !t.key.trim() || t.percent === null));

  ngOnInit(): void {
    forkJoin({
      settings: this.api.getSettings().pipe(catchError(() => of(DEFAULT_SETTINGS))),
      targets: this.api.getTargets().pipe(catchError(() => of({items: [] as AllocationTarget[]}))),
      benchmarks: this.api.getBenchmarks().pipe(catchError(() => of({indices: [], overrides: []} as AnalysisBenchmarksReport))),
      positions: this.api.getPositions(this.scope.scope()).pipe(catchError(() => of(undefined))),
    }).subscribe(r => {
      this.applySettings(r.settings ?? DEFAULT_SETTINGS);
      this.targets.set((r.targets?.items ?? []).map(t => ({dimension: t.dimension, key: t.key, percent: round(t.target * 100)})));
      this.benchmarks.set((r.benchmarks?.indices ?? []) as BenchmarkRef[]);
      this.overrides.set(overrideMap(r.benchmarks?.overrides));
      this.positions.set(r.positions?.items ?? []);
      this.loading.set(false);
    });
  }

  private applySettings(s: AnalysisSettings): void {
    this.percents = Object.fromEntries(THRESHOLD_FIELDS.map(f => [f, round((s[f] ?? DEFAULT_SETTINGS[f]) * 100)]));
    this.duplicateCorrelation = s.duplicate_correlation ?? DEFAULT_SETTINGS.duplicate_correlation;
    this.notifyCritical = s.notify_critical ?? true;
  }

  protected saveSettings(): void {
    const body = {
      ...Object.fromEntries(THRESHOLD_FIELDS.map(f => [f, (this.percents[f] ?? 0) / 100])),
      duplicate_correlation: this.duplicateCorrelation,
      notify_critical: this.notifyCritical,
    } as AnalysisSettings;
    this.savingSettings.set(true);
    this.api.updateSettings(body).subscribe({
      next: s => {
        this.applySettings(s ?? body);
        this.savingSettings.set(false);
        this.notificationService.showToastSuccess('analysis.settings.saved');
      },
      error: () => {
        this.savingSettings.set(false);
        this.notificationService.showToastError('analysis.settings.save-error');
      },
    });
  }

  protected addTarget(): void {
    this.targets.update(t => [...t, {dimension: 'asset_type', key: '', percent: null}]);
  }

  protected updateTarget(index: number, patch: Partial<TargetRow>): void {
    this.targets.update(t => t.map((row, i) => i === index ? {...row, ...patch} : row));
  }

  protected removeTarget(index: number): void {
    this.targets.update(t => t.filter((_, i) => i !== index));
  }

  protected saveTargets(): void {
    if (this.invalidDimensions().length || this.hasIncompleteRows()) {
      return;
    }
    this.savingTargets.set(true);
    this.api.updateTargets(this.targetItems()).subscribe({
      next: () => {
        this.savingTargets.set(false);
        this.notificationService.showToastSuccess('analysis.targets.saved');
      },
      error: e => {
        this.savingTargets.set(false);
        this.notificationService.showToastError(analysisErrorKey(e, 'analysis.targets.save-error'));
      },
    });
  }

  protected setBenchmark(assetId: string, benchmarkId: string | null): void {
    const previous = this.overrides()[assetId] ?? null;
    this.overrides.update(o => ({...o, [assetId]: benchmarkId}));
    this.api.setBenchmark(assetId, benchmarkId).subscribe({
      next: o => {
        if (o?.asset_id) {
          this.overrides.update(m => ({...m, ...overrideMap([o])}));
        }
        this.notificationService.showToastSuccess('analysis.benchmarks.saved');
      },
      error: () => {
        this.overrides.update(o => ({...o, [assetId]: previous}));
        this.notificationService.showToastError('analysis.benchmarks.save-error');
      },
    });
  }

  protected sumOf(dimension: string): number {
    return this.sums()[dimension] ?? 0;
  }

  protected dimensionsInUse(): TargetDimension[] {
    return TARGET_DIMENSIONS.filter(d => this.targets().some(t => t.dimension === d));
  }
}

/**
 * Asset -> selected benchmark of the override select: the explicit override, null ("default") when the
 * backend resolved the default benchmark.
 */
export function overrideMap(overrides: AnalysisBenchmarkOverride[] | null | undefined): Record<string, string | null> {
  return Object.fromEntries((overrides ?? []).filter(o => o.asset_id).map(o => [o.asset_id as string, o.is_default ? null : o.benchmark_asset_id ?? null]));
}

function round(v: number): number {
  return Math.round(v * 100) / 100;
}

/** Edited rows (percent) to API targets (fractions), incomplete rows skipped. */
export function toTargets(rows: {dimension: TargetDimension; key: string; percent: number | null}[]): AllocationTarget[] {
  return rows
    .filter(r => r.key.trim() && r.percent !== null)
    .map(r => ({dimension: r.dimension, key: r.dimension === 'asset' ? r.key : r.key.trim(), target: Math.round((r.percent as number) * 100) / 10000}));
}
