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

/** Account type groups, in display order (French tax wrappers first). */
export type AccountTypeGroupKey = 'envelopes' | 'savings' | 'crypto' | 'bank' | 'other';

export const ACCOUNT_TYPE_GROUPS: {key: AccountTypeGroupKey; types: ModelsAccountType[]}[] = [
  {key: 'envelopes', types: ['pea', 'pea_pme', 'cto', 'assurance_vie', 'per']},
  {key: 'savings', types: ['savings']},
  {key: 'crypto', types: ['exchange', 'wallet']},
  {key: 'bank', types: ['bank']},
  {key: 'other', types: ['brokerage', 'other']},
];

/** Option groups of a grouped type select (labels are translation keys). */
export interface AccountTypeOptionGroup {
  label: string;
  items: {label: string; value: ModelsAccountType}[];
}

/** Builds the option groups of the account type select; types unknown to the groups end up in "other". */
export function accountTypeOptionGroups(types: ModelsAccountType[] = ACCOUNT_TYPES): AccountTypeOptionGroup[] {
  const known = new Set(ACCOUNT_TYPE_GROUPS.flatMap(g => g.types));
  return ACCOUNT_TYPE_GROUPS
    .map(group => ({
      label: `accounts.type-groups.${group.key}`,
      items: [...group.types.filter(t => types.includes(t)), ...(group.key === 'other' ? types.filter(t => !known.has(t)) : [])]
        .map(value => ({label: accountTypeLabel(value), value})),
    }))
    .filter(group => group.items.length > 0);
}

/** Group of an account type. */
export function accountTypeGroup(type: string | null | undefined): AccountTypeGroupKey {
  return ACCOUNT_TYPE_GROUPS.find(g => g.types.includes(type as ModelsAccountType))?.key ?? 'other';
}

/** Whether the account type is a French tax wrapper with a holding period (PEA, PEA-PME, life insurance, PER). */
export function isTaxWrapper(type: string | null | undefined): boolean {
  return type === 'pea' || type === 'pea_pme' || type === 'assurance_vie' || type === 'per';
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
