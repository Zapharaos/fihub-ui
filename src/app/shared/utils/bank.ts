import {ModelsBankConnection} from '@core/api';
import {environment} from '../../../environments/environment';

/** Countries offered by the add-bank wizard (ISO 3166-1 alpha-2), Enable Banking coverage. */
export const BANK_COUNTRIES = [
  'AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GB', 'GR', 'HR', 'HU', 'IE', 'IS', 'IT',
  'LI', 'LT', 'LU', 'LV', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK',
];

/** Known bank error codes (backend `message`), each with an i18n key `bank.errors.<code>`. */
export const BANK_ERROR_CODES = [
  'bank-credentials-invalid', 'bank-credentials-missing', 'bank-private-key-invalid', 'bank-environment-invalid',
  'bank-session-expired', 'bank-state-invalid', 'bank-country-invalid', 'bank-aspsp-invalid',
];

/** Route of the bank connections settings page and of the user guide. */
export const BANK_SETTINGS_ROUTE = '/profile/bank';
export const BANK_GUIDE_ROUTE = '/aide/connexions-bancaires';

/** Redirect URL to register in the Enable Banking application (backend BANK_REDIRECT_URL). */
export function bankRedirectUrl(apiUrl: string = environment.apiUrl): string {
  return `${apiUrl.replace(/\/+$/, '')}/api/v1/bank/callback`;
}

/** i18n key of a bank error (HTTP error or callback reason code). */
export function bankErrorKey(error: {status?: number; error?: {message?: string}} | string | null | undefined): string {
  const code = typeof error === 'string' ? error : error?.error?.message;
  if (code && BANK_ERROR_CODES.includes(code)) {
    return `bank.errors.${code}`;
  }
  if (typeof error !== 'string' && error?.status === 503) {
    return 'bank.errors.provider-unavailable';
  }
  return 'bank.errors.unknown';
}

/** Whole days left before a date (negative when past), null when unknown. */
export function daysUntil(date: string | undefined | null, now: Date = new Date()): number | null {
  if (!date) {
    return null;
  }
  const t = new Date(date).getTime();
  if (isNaN(t)) {
    return null;
  }
  return Math.ceil((t - now.getTime()) / 86_400_000);
}

/** PrimeNG tag severity of a connection status. */
export function bankStatusSeverity(status: ModelsBankConnection['status']): 'success' | 'warn' | 'danger' | 'secondary' | 'info' {
  switch (status) {
    case 'active': return 'success';
    case 'expiring': return 'warn';
    case 'expired':
    case 'error': return 'danger';
    case 'pending': return 'info';
    default: return 'secondary';
  }
}

/** Connections that need a reconnection (consent expiring or expired). */
export function connectionsNeedingAttention(connections: ModelsBankConnection[]): ModelsBankConnection[] {
  return connections.filter(c => c.status === 'expiring' || c.status === 'expired');
}

/** Whether a text looks like a PEM private key. */
export function isPemPrivateKey(text: string): boolean {
  return /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]+-----END [A-Z ]*PRIVATE KEY-----/.test(text.trim());
}

/** Reads a file as text in the browser (the key never leaves the page except to the fihub API). */
export function readFileAsText(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}
