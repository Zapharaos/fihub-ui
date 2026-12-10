import {Component, computed, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {takeUntilDestroyed, toObservable} from '@angular/core/rxjs-interop';
import {FormsModule} from '@angular/forms';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {SelectButton} from 'primeng/selectbutton';
import {Tag} from 'primeng/tag';
import {catchError, combineLatest, of, switchMap, tap} from 'rxjs';
import {ListSkeletonComponent} from '@shared/components/list-skeleton/list-skeleton.component';
import {UtcDatePipe} from '@shared/pipes/utc-date.pipe';
import {AnalysisApiService, AnalysisSignal, SignalSeverity} from '../analysis-api.service';
import {
  AnalysisScopeService,
  formatSignalParams,
  groupSignals,
  SEVERITY_ORDER,
  signalDescriptionKey,
  signalSeverity,
} from '../analysis-utils';
import {SimulateSaleDialogComponent} from '../components/simulate-sale-dialog.component';

/** Signals grouped by severity, text rendered from `title_key` + `params`; asset signals offer a sale simulation. */
@Component({
  selector: 'app-analysis-signals',
  imports: [FormsModule, TranslatePipe, Button, SelectButton, Tag, ListSkeletonComponent, UtcDatePipe, SimulateSaleDialogComponent],
  templateUrl: './analysis-signals.component.html',
})
export class AnalysisSignalsComponent implements OnInit {
  private readonly api = inject(AnalysisApiService);
  protected readonly scope = inject(AnalysisScopeService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly signalSeverity = signalSeverity;
  protected readonly descriptionKey = signalDescriptionKey;
  protected readonly severityOptions = SEVERITY_ORDER.map(s => ({value: s, label: `analysis.severity.${s}`}));
  protected readonly severities = signal<SignalSeverity[]>([]);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly items = signal<AnalysisSignal[]>([]);
  protected readonly groups = computed(() => groupSignals(this.items()));

  protected readonly dialogVisible = signal(false);
  protected readonly selected = signal<AnalysisSignal | undefined>(undefined);
  protected readonly selectedSymbol = computed(() => this.symbol(this.selected()));
  protected readonly dialogAccounts = computed(() => {
    const ids = this.scope.accountIds();
    const accounts = this.scope.accounts();
    return ids.length ? accounts.filter(a => a.id && ids.includes(a.id)) : accounts;
  });

  private readonly severities$ = toObservable(this.severities);
  private readonly scope$ = toObservable(this.scope.scope);

  ngOnInit(): void {
    combineLatest([this.scope$, this.severities$]).pipe(
      tap(() => {
        this.loading.set(true);
        this.failed.set(false);
      }),
      switchMap(([s, sev]) => this.api.getSignals(s, sev).pipe(catchError(() => {
        this.failed.set(true);
        return of({items: [] as AnalysisSignal[]});
      }))),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(r => {
      this.items.set(r?.items ?? []);
      this.loading.set(false);
    });
  }

  /** i18n params of a signal, numbers formatted for the current language. */
  protected params(s: AnalysisSignal): Record<string, string> {
    return formatSignalParams(s.params, this.translate.getCurrentLang() || 'en');
  }

  protected symbol(s: AnalysisSignal | undefined): string {
    const v = s?.params?.['symbol'];
    return typeof v === 'string' ? v : '';
  }

  protected simulate(s: AnalysisSignal): void {
    this.selected.set(s);
    this.dialogVisible.set(true);
  }

  protected retry(): void {
    this.severities.set([...this.severities()]);
  }
}
