import {ModelsAccountType} from '@core/api';
import {ACCOUNT_TYPES, accountTypeGroup, accountTypeOptionGroups, isTaxWrapper} from './accounts';

describe('account type utils', () => {
  it('should group every account type exactly once', () => {
    const groups = accountTypeOptionGroups();
    const values = groups.flatMap(g => g.items.map(i => i.value));

    expect(groups.map(g => g.label)).toEqual([
      'accounts.type-groups.envelopes', 'accounts.type-groups.savings', 'accounts.type-groups.crypto',
      'accounts.type-groups.bank', 'accounts.type-groups.other',
    ]);
    expect([...values].sort()).toEqual([...ACCOUNT_TYPES].sort());
    expect(groups[0].items[0]).toEqual({label: 'accounts.types.pea', value: 'pea'});
  });

  it('should put unknown types in "other" and drop empty groups', () => {
    const groups = accountTypeOptionGroups(['pea', 'future' as ModelsAccountType]);

    expect(groups.map(g => g.label)).toEqual(['accounts.type-groups.envelopes', 'accounts.type-groups.other']);
    expect(groups[1].items.map(i => i.value)).toEqual(['future']);
  });

  it('should find the group of a type', () => {
    expect(accountTypeGroup('assurance_vie')).toBe('envelopes');
    expect(accountTypeGroup('wallet')).toBe('crypto');
    expect(accountTypeGroup(undefined)).toBe('other');
  });

  it('should detect the tax wrappers', () => {
    expect(isTaxWrapper('pea')).toBe(true);
    expect(isTaxWrapper('per')).toBe(true);
    expect(isTaxWrapper('cto')).toBe(false);
  });
});
