import {isValidAddress, syncErrorKey} from './sync.utils';

describe('sync utils', () => {
  it('should map error codes to translation keys', () => {
    expect(syncErrorKey('key-not-read-only')).toBe('accounts.sync.errors.key-not-read-only');
    expect(syncErrorKey('weird')).toBe('accounts.sync.errors.unknown');
    expect(syncErrorKey(null)).toBe('accounts.sync.errors.unknown');
    expect(syncErrorKey('bank-session-expired')).toBe('bank.errors.bank-session-expired');
    expect(syncErrorKey('bank-provider-unavailable')).toBe('bank.errors.provider-unavailable');
  });

  it('should validate wallet address formats', () => {
    expect(isValidAddress('bitcoin', 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq')).toBe(true);
    expect(isValidAddress('bitcoin', '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')).toBe(true);
    expect(isValidAddress('bitcoin', '3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy')).toBe(true);
    expect(isValidAddress('bitcoin', '0x52908400098527886E0F7030069857D2E4169EE7')).toBe(false);
    expect(isValidAddress('bitcoin', 'bc1qOOPS')).toBe(false);
    expect(isValidAddress('ethereum', '0x52908400098527886E0F7030069857D2E4169EE7')).toBe(true);
    expect(isValidAddress('ethereum', '0x123')).toBe(false);
    expect(isValidAddress('binance', 'anything')).toBe(true);
  });
});
