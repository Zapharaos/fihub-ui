import {ChangeDetectionStrategy, Component, effect, inject, input, model, signal, untracked} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {TranslatePipe} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {Dialog} from 'primeng/dialog';
import {InputNumber} from 'primeng/inputnumber';
import {Message} from 'primeng/message';
import {Select} from 'primeng/select';
import {ModelsAccount} from '@core/api';
import {MoneyPipe} from '@shared/pipes/money.pipe';
import {PercentValuePipe} from '@shared/pipes/percent-value.pipe';
import {signClass} from '@shared/utils/portfolio';
import {AnalysisApiService, analysisErrorKey, SimulateSaleResult} from '../analysis-api.service';
import {str} from '../analysis-utils';

/** "Simulate the sale" of a position: proceeds, realized P&L and tax breakdown by wrapper (POST /analysis/simulate-sale). */
@Component({
  selector: 'app-simulate-sale-dialog',
  imports: [FormsModule, TranslatePipe, Button, Dialog, InputNumber, Message, Select, MoneyPipe, PercentValuePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p-dialog [visible]="visible()" (visibleChange)="visible.set($event)" [modal]="true" [draggable]="false"
              [style]="{width: '36rem'}" [breakpoints]="{'640px': '95vw'}"
              header="{{ 'analysis.simulate.title' | translate: {symbol: symbol()} }}">
      <div class="flex flex-col gap-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="flex flex-col gap-1">
            <label for="sim-account" class="text-sm font-medium">{{ 'analysis.simulate.account' | translate }}</label>
            <p-select inputId="sim-account" [options]="accounts()" optionLabel="name" optionValue="id" appendTo="body"
                      [ngModel]="accountId()" (ngModelChange)="accountId.set($event)" [placeholder]="'analysis.simulate.account-placeholder' | translate" />
          </div>
          <div class="flex flex-col gap-1">
            <label for="sim-quantity" class="text-sm font-medium">{{ 'analysis.simulate.quantity' | translate }}</label>
            <p-inputnumber inputId="sim-quantity" [ngModel]="quantity()" (ngModelChange)="quantity.set($event)" [min]="0"
                           [maxFractionDigits]="8" [placeholder]="'analysis.simulate.quantity-all' | translate" />
          </div>
        </div>
        <p-button [label]="'analysis.simulate.run' | translate" icon="pi pi-calculator" [loading]="loading()" [disabled]="!accountId()" (click)="run()" />

        @if (failed()) {
          <p-message severity="error">{{ errorKey() | translate }}</p-message>
        }
        @if (result(); as r) {
          <dl class="grid grid-cols-2 gap-x-4 gap-y-2 m-0 text-sm">
            <dt class="text-surface-500">{{ 'analysis.simulate.proceeds' | translate }}</dt><dd class="m-0 text-right">{{ str(r.proceeds) | money: currency() }}</dd>
            <dt class="text-surface-500">{{ 'analysis.simulate.fees' | translate }}</dt><dd class="m-0 text-right">{{ str(r.fees_estimate) | money: currency() }}</dd>
            <dt class="text-surface-500">{{ 'analysis.simulate.cost-basis' | translate }}</dt><dd class="m-0 text-right">{{ str(r.cost_basis) | money: currency() }}</dd>
            <dt class="text-surface-500">{{ 'analysis.simulate.realized-pnl' | translate }}</dt><dd class="m-0 text-right" [class]="signClass(str(r.realized_pnl))">{{ str(r.realized_pnl) | money: currency() }}</dd>
          </dl>
          <section class="rounded-lg border border-surface-200 dark:border-surface-800 p-3 flex flex-col gap-2">
            <h3 class="text-sm font-semibold m-0">{{ 'analysis.simulate.tax' | translate }} · {{ 'analysis.tax.regime.' + r.tax.regime | translate }}</h3>
            <dl class="grid grid-cols-2 gap-x-4 gap-y-1 m-0 text-sm">
              <dt class="text-surface-500">{{ 'analysis.simulate.taxable-gain' | translate }}</dt><dd class="m-0 text-right">{{ str(r.tax.taxable_gain) | money: currency() }}</dd>
              <dt class="text-surface-500">{{ 'analysis.simulate.income-tax' | translate }}</dt><dd class="m-0 text-right">{{ str(r.tax.income_tax) | money: currency() }}</dd>
              <dt class="text-surface-500">{{ 'analysis.simulate.social-charges' | translate }}</dt><dd class="m-0 text-right">{{ str(r.tax.social_charges) | money: currency() }}</dd>
              <dt class="font-medium">{{ 'analysis.simulate.tax-total' | translate }}</dt><dd class="m-0 text-right font-medium">{{ str(r.tax.total) | money: currency() }}</dd>
            </dl>
            @for (note of r.tax.notes_keys; track note) {
              <p class="text-xs text-surface-500 m-0"><i class="pi pi-info-circle text-xs"></i> {{ note | translate }}</p>
            }
          </section>
          <dl class="grid grid-cols-2 gap-x-4 gap-y-1 m-0 text-sm">
            <dt class="font-semibold">{{ 'analysis.simulate.net-proceeds' | translate }}</dt><dd class="m-0 text-right font-semibold">{{ str(r.net_proceeds) | money: currency() }}</dd>
            <dt class="text-surface-500">{{ 'analysis.simulate.new-weight' | translate }}</dt><dd class="m-0 text-right">{{ r.new_weight | pct: 'ratio' }}</dd>
          </dl>
          <p class="text-xs text-surface-500 m-0">{{ 'analysis.simulate.disclaimer' | translate }}</p>
        }
      </div>
    </p-dialog>
  `,
})
export class SimulateSaleDialogComponent {
  private readonly api = inject(AnalysisApiService);

  readonly visible = model(false);
  readonly assetId = input<string | null>(null);
  readonly symbol = input('');
  readonly initialAccountId = input<string | null>(null);
  readonly accounts = input<ModelsAccount[]>([]);
  readonly currency = input<string | undefined>();

  protected readonly accountId = signal<string | null>(null);
  protected readonly quantity = signal<number | null>(null);
  protected readonly loading = signal(false);
  protected readonly failed = signal(false);
  protected readonly errorKey = signal('analysis.simulate.error');
  protected readonly result = signal<SimulateSaleResult | undefined>(undefined);
  protected readonly signClass = signClass;
  protected readonly str = str;

  constructor() {
    // reset on each opening
    effect(() => {
      if (this.visible()) {
        untracked(() => this.reset());
      }
    });
  }

  private reset(): void {
    this.accountId.set(this.initialAccountId() ?? (this.accounts().length === 1 ? this.accounts()[0].id ?? null : null));
    this.quantity.set(null);
    this.result.set(undefined);
    this.failed.set(false);
  }

  run(): void {
    const accountId = this.accountId();
    const assetId = this.assetId();
    if (!accountId || !assetId) {
      return;
    }
    this.loading.set(true);
    this.failed.set(false);
    const quantity = this.quantity();
    this.api.simulateSale({account_id: accountId, asset_id: assetId, ...(quantity ? {quantity} : {})}).subscribe({
      next: r => {
        this.result.set(r);
        this.loading.set(false);
      },
      error: e => {
        this.errorKey.set(analysisErrorKey(e, 'analysis.simulate.error'));
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }
}
