import {ModelsAccountType} from "@core/api";
import {AccountWithImage, BrokerWithImage} from "@shared/services/broker-image.service";

/** All account types, in display order. */
export const ACCOUNT_TYPES: ModelsAccountType[] = Object.values(ModelsAccountType);

/** Max length of an account name / external reference (backend limits). */
export const ACCOUNT_NAME_MAX_LENGTH = 100;
export const ACCOUNT_EXTERNAL_REF_MAX_LENGTH = 200;

/** Translation key of an account type. */
export function accountTypeLabel(type: string | null | undefined): string {
  return type ? `accounts.types.${type}` : '';
}

/** Accounts of a same broker (used by grouped selects and the accounts page). */
export interface AccountGroup {
  label: string;
  value: string;
  broker: BrokerWithImage;
  items: AccountWithImage[];
}

/**
 * Groups accounts by broker, groups and accounts sorted by name.
 * Archived accounts are left out unless `includeArchived`.
 */
export function groupAccountsByBroker(accounts: AccountWithImage[], includeArchived = false): AccountGroup[] {
  const groups = new Map<string, AccountGroup>();
  for (const account of accounts) {
    if (account.archived && !includeArchived) {
      continue;
    }
    const brokerId = account.broker?.id ?? account.broker_id ?? '';
    let group = groups.get(brokerId);
    if (!group) {
      group = {label: account.broker?.name ?? '', value: brokerId, broker: account.broker, items: []};
      groups.set(brokerId, group);
    }
    group.items.push(account);
  }
  const byName = (a?: string, b?: string) => (a ?? '').localeCompare(b ?? '');
  const result = [...groups.values()].sort((a, b) => byName(a.label, b.label));
  result.forEach(group => group.items.sort((a, b) => byName(a.name, b.name)));
  return result;
}
