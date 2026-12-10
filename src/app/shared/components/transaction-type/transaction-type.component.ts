import {ChangeDetectionStrategy, Component, computed, input} from '@angular/core';
import {TranslatePipe} from '@ngx-translate/core';
import {Tooltip} from 'primeng/tooltip';
import {transactionTypeLabel, transactionTypeSeverity} from '@shared/utils/transaction-types';

const ICONS: Record<string, string> = {
  BUY: 'pi-plus', SELL: 'pi-minus', SAVINGS_PLAN: 'pi-replay', ROUND_UP: 'pi-angle-double-up', SAVEBACK: 'pi-gift',
  DEPOSIT: 'pi-arrow-down', WITHDRAWAL: 'pi-arrow-up', TRANSFER_IN: 'pi-sign-in', TRANSFER_OUT: 'pi-sign-out',
  DIVIDEND: 'pi-money-bill', INTEREST: 'pi-percentage', STAKING_REWARD: 'pi-bolt', FEE: 'pi-tag', SPLIT: 'pi-arrows-h',
};

const TONES: Record<string, string> = {
  success: 'bg-green-500/10 text-green-600 dark:text-green-400',
  danger: 'bg-red-500/10 text-red-600 dark:text-red-400',
  info: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
  warn: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
};

/** Transaction type: a small tinted icon and a short label (the full label on hover). */
@Component({
  selector: 'app-transaction-type',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, Tooltip],
  host: {class: 'inline-flex items-center gap-2 min-w-0'},
  template: `
    <span class="inline-flex items-center justify-center size-6 shrink-0 rounded-md {{ tone() }}" aria-hidden="true">
      <i class="pi {{ icon() }} !text-[11px]"></i>
    </span>
    <span class="text-sm truncate" [pTooltip]="label() | translate" tooltipPosition="top">{{ 'transactions.types-short.' + type() | translate }}</span>
  `,
})
export class TransactionTypeComponent {
  readonly type = input<string | null | undefined>();
  protected readonly label = computed(() => transactionTypeLabel(this.type()));
  protected readonly icon = computed(() => ICONS[this.type() ?? ''] ?? 'pi-circle');
  protected readonly tone = computed(() => TONES[transactionTypeSeverity(this.type()) ?? ''] ?? 'bg-surface-500/10 text-surface-500');
}
