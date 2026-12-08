import {ChangeDetectionStrategy, Component, computed, input, model, output} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {TranslatePipe} from '@ngx-translate/core';
import {SelectButton} from 'primeng/selectbutton';
import {DatePicker} from 'primeng/datepicker';
import {PeriodSelection, PORTFOLIO_PERIODS, PortfolioPeriod} from '@shared/utils/portfolio';

/**
 * Shared period selector of the portfolio charts: compact segmented buttons (1D 7D 1M 3M YTD 1Y 3Y ALL), plus
 * "Custom" opening a date range picker when `allowCustom`. `periodChange` fires for a preset, or for CUSTOM
 * once both bounds of the range are picked.
 */
@Component({
  selector: 'app-period-selector',
  imports: [FormsModule, TranslatePipe, SelectButton, DatePicker],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-center gap-2">
      <p-selectbutton size="small" [options]="options()" [allowEmpty]="false" [ngModel]="period()" (ngModelChange)="onPeriod($event)"
                      [ariaLabel]="'dashboard.period.label' | translate" styleClass="period-selector">
        <ng-template #item let-p>{{ 'periods.' + p | translate }}</ng-template>
      </p-selectbutton>
      @if (period() === 'CUSTOM') {
        <p-datepicker size="small" selectionMode="range" [ngModel]="customRange()" (ngModelChange)="onRange($event)" [readonlyInput]="true"
                      [showIcon]="true" [maxDate]="today" appendTo="body" [placeholder]="'scope.chart.custom-placeholder' | translate"
                      styleClass="w-60" />
      }
    </div>
  `,
})
export class PeriodSelectorComponent {
  readonly period = model<PeriodSelection>('1Y');
  readonly customRange = model<Date[] | null>(null);
  readonly allowCustom = input(false);
  readonly periods = input<PortfolioPeriod[]>(PORTFOLIO_PERIODS);
  /** Fires when the selection is usable (preset, or complete custom range). */
  readonly changed = output<PeriodSelection>();

  protected readonly today = new Date();
  protected readonly options = computed<PeriodSelection[]>(() => this.allowCustom() ? [...this.periods(), 'CUSTOM'] : this.periods());

  protected onPeriod(value: PeriodSelection | null): void {
    if (!value) return;
    this.period.set(value);
    if (value !== 'CUSTOM') {
      this.customRange.set(null);
      this.changed.emit(value);
    }
  }

  protected onRange(range: Date[] | null): void {
    this.customRange.set(range);
    if (range?.[0] && range?.[1]) {
      this.changed.emit('CUSTOM');
    }
  }
}
