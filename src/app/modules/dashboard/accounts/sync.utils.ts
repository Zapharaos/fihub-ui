import {ModelsSyncRunStatus} from '@core/api';
import {BANK_ERROR_CODES} from '@shared/utils/bank';

/** Error codes of the sync API (contract phase 2), each has a `accounts.sync.errors.<code>` translation. */
export const SYNC_ERROR_CODES = [
    'provider-invalid', 'provider-unavailable', 'address-invalid', 'credentials-required', 'credentials-invalid',
    'key-not-read-only', 'permission-denied', 'sync-already-running', 'sync-not-configured',
    'network', 'rate-limited', 'provider-error', 'unknown',
] as const;

/** Translation key of a sync error code (unknown codes fall back to a generic message); the runs of the bank
 *  connections carry the bank error codes. */
export function syncErrorKey(code: string | null | undefined): string {
    if (code && BANK_ERROR_CODES.includes(code)) {
        return `bank.errors.${code}`;
    }
    if (code === 'bank-provider-unavailable') {
        return 'bank.errors.provider-unavailable';
    }
    return (SYNC_ERROR_CODES as readonly string[]).includes(code ?? '')
        ? `accounts.sync.errors.${code}` : 'accounts.sync.errors.unknown';
}

export function syncStatusSeverity(status: ModelsSyncRunStatus | null | undefined): 'success' | 'danger' | 'info' | 'secondary' {
    switch (status) {
        case 'success': return 'success';
        case 'error': return 'danger';
        case 'queued':
        case 'running': return 'info';
        default: return 'secondary';
    }
}

export const WALLET_ADDRESS_PATTERNS: Record<string, RegExp> = {
    // legacy (1…), P2SH (3…), bech32/bech32m (bc1…); xpub/zpub are validated by the backend
    bitcoin: /^(bc1[02-9ac-hj-np-z]{11,71}|BC1[02-9AC-HJ-NP-Z]{11,71}|[13][1-9A-HJ-NP-Za-km-z]{25,34}|[xyz]pub[1-9A-HJ-NP-Za-km-z]{100,112})$/,
    ethereum: /^0x[0-9a-fA-F]{40}$/,
};

/** Basic client-side format check of a public address (the backend validates for real). */
export function isValidAddress(provider: string | null | undefined, address: string): boolean {
    const pattern = WALLET_ADDRESS_PATTERNS[provider ?? ''];
    return !pattern || pattern.test(address.trim());
}
