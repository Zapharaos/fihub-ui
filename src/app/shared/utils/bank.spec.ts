import {
  bankErrorKey, bankRedirectUrl, bankStatusSeverity, connectionsNeedingAttention, daysUntil, isPemPrivateKey, readFileAsText,
} from './bank';

describe('bank utils', () => {
  it('builds the redirect URL from the API base', () => {
    expect(bankRedirectUrl('https://api.example.com/')).toBe('https://api.example.com/api/v1/bank/callback');
  });

  it('maps error codes to i18n keys', () => {
    expect(bankErrorKey({status: 400, error: {message: 'bank-credentials-invalid'}})).toBe('bank.errors.bank-credentials-invalid');
    expect(bankErrorKey('bank-state-invalid')).toBe('bank.errors.bank-state-invalid');
    expect(bankErrorKey({status: 503})).toBe('bank.errors.provider-unavailable');
    expect(bankErrorKey('weird')).toBe('bank.errors.unknown');
    expect(bankErrorKey(null)).toBe('bank.errors.unknown');
  });

  it('computes days until a date', () => {
    const now = new Date('2026-01-01T00:00:00Z');
    expect(daysUntil('2026-01-13T00:00:00Z', now)).toBe(12);
    expect(daysUntil('2025-12-31T00:00:00Z', now)).toBe(-1);
    expect(daysUntil(undefined, now)).toBeNull();
    expect(daysUntil('nope', now)).toBeNull();
  });

  it('maps statuses to severities', () => {
    expect(bankStatusSeverity('active')).toBe('success');
    expect(bankStatusSeverity('expiring')).toBe('warn');
    expect(bankStatusSeverity('expired')).toBe('danger');
    expect(bankStatusSeverity('revoked')).toBe('secondary');
  });

  it('keeps the connections needing a reconnection', () => {
    const list = [{id: '1', status: 'active'}, {id: '2', status: 'expiring'}, {id: '3', status: 'expired'}] as never[];
    expect(connectionsNeedingAttention(list).map(c => c.id)).toEqual(['2', '3']);
  });

  it('recognizes PEM private keys', () => {
    expect(isPemPrivateKey('-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n')).toBe(true);
    expect(isPemPrivateKey('-----BEGIN RSA PRIVATE KEY-----\nabc\n-----END RSA PRIVATE KEY-----')).toBe(true);
    expect(isPemPrivateKey('-----BEGIN PUBLIC KEY-----\nabc\n-----END PUBLIC KEY-----')).toBe(false);
    expect(isPemPrivateKey('hello')).toBe(false);
  });

  it('reads a file as text', async () => {
    await expect(readFileAsText(new Blob(['hello']))).resolves.toBe('hello');
  });
});
