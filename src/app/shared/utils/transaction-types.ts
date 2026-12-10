import {ModelsTransactionType} from "@core/api";

export type TagSeverity = 'success' | 'secondary' | 'info' | 'warn' | 'danger' | 'contrast' | undefined;

/** All transaction types, in display order. */
export const TRANSACTION_TYPES: ModelsTransactionType[] = Object.values(ModelsTransactionType);

/** Translation key of a transaction type. */
export function transactionTypeLabel(type: string | null | undefined): string {
  return type ? `transactions.types.${type}` : '';
}

/**
 * Tag severity of a transaction type: inflows in green, outflows in red, income in blue, neutral otherwise.
 */
export function transactionTypeSeverity(type: string | null | undefined): TagSeverity {
  switch (type) {
    case 'BUY':
    case 'ROUND_UP':
    case 'SAVINGS_PLAN':
    case 'DEPOSIT':
    case 'TRANSFER_IN':
      return 'success';
    case 'SELL':
    case 'WITHDRAWAL':
    case 'TRANSFER_OUT':
      return 'danger';
    case 'DIVIDEND':
    case 'INTEREST':
    case 'STAKING_REWARD':
    case 'SAVEBACK':
      return 'info';
    case 'FEE':
      return 'warn';
    case 'SPLIT':
      return 'secondary';
    default:
      return undefined;
  }
}
