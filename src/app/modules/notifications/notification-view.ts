import {ModelsNotification} from '@core/api';

export interface NotificationView {
  icon: string;
  tone: 'info' | 'success' | 'warn';
  titleKey: string;
  bodyKey: string;
  params: Record<string, string>;
  /** In-app page with the details (router path and query). */
  link?: {path: string; query?: Record<string, string>};
}

/** Dashboard period showing each recap period (same as the link of the channel messages). */
const RECAP_PERIODS: Record<string, string> = {daily: '1D', weekly: '7D', monthly: '1M', yearly: '1Y'};

function view(icon: string, tone: NotificationView['tone'], key: string, params: Record<string, string>): NotificationView {
  return {
    icon, tone, params,
    titleKey: `notifications.types.${key}.title`,
    bodyKey: `notifications.types.${key}.body`,
  };
}

/** Maps a backend notification (type + data) to its presentation (icon, tone, translation keys). */
export function toNotificationView(n: ModelsNotification): NotificationView {
  const data = (n.data ?? {}) as Record<string, unknown>;
  const str = (k: string) => {
    const v = data[k];
    return typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '';
  };
  switch (n.type) {
    case 'login_new_device':
      return view('pi-desktop', 'warn', 'login-new-device', {user_agent: str('user_agent'), ip_address: str('ip_address')});
    case 'password_changed':
      return view('pi-lock', 'warn', 'password-changed', {});
    case 'broker_linked':
      return view('pi-link', 'success', 'broker-linked', {broker_name: str('broker_name')});
    case 'mcp_token_created':
      return view('pi-key', 'info', 'mcp-token-created', {name: str('name')});
    case 'two_factor_enabled':
      return view('pi-shield', 'success', 'two-factor-enabled', {});
    case 'two_factor_disabled':
      return view('pi-shield', 'warn', 'two-factor-disabled', {});
    case 'two_factor_recovery_used':
      return view('pi-key', 'warn', 'two-factor-recovery-used', {});
    case 'email_changed':
      return view('pi-envelope', 'warn', 'email-changed', {old_email: str('old_email'), new_email: str('new_email')});
    case 'sync_completed':
      return view('pi-sync', 'success', 'sync-completed', {account_name: str('account_name'), imported: str('imported')});
    case 'sync_failed':
      return view('pi-exclamation-triangle', 'warn', 'sync-failed', {account_name: str('account_name')});
    case 'alert_strong_move': {
      const target = str('target') === 'asset' ? 'asset' : 'portfolio';
      const down = str('change_percent').startsWith('-');
      return view(down ? 'pi-arrow-down-right' : 'pi-arrow-up-right', 'warn', `alert-strong-move-${target}`, {
        change_percent: str('change_percent'), threshold: str('threshold'), date: str('date'),
        symbol: str('symbol'), name: str('name') || str('symbol'),
      });
    }
    case 'alert_sync_broken':
      return view('pi-exclamation-triangle', 'warn', 'alert-sync-broken', {account_name: str('account_name'), failures: str('failures')});
    case 'alert_missing_price':
      return view('pi-question-circle', 'warn', 'alert-missing-price', {
        symbol: str('symbol'), name: str('name') || str('symbol'), last_close: str('last_close'),
      });
    case 'alert_consent_expiring':
      return view('pi-clock', 'warn', 'alert-consent-expiring', {account_name: str('account_name'), expires_at: str('expires_at')});
    case 'bank_consent_expiring':
      return view('pi-clock', 'warn', 'bank-consent-expiring', {bankName: str('bankName'), daysLeft: str('daysLeft'), validUntil: str('validUntil')});
    case 'bank_consent_expired':
      return view('pi-exclamation-circle', 'warn', 'bank-consent-expired', {bankName: str('bankName'), validUntil: str('validUntil')});
    case 'analysis_signal_critical': {
      const params = (data['params'] ?? {}) as Record<string, unknown>;
      const symbol = typeof params['symbol'] === 'string' ? params['symbol'] : '';
      return view('pi-exclamation-circle', 'warn', symbol ? 'analysis-signal-critical-asset' : 'analysis-signal-critical',
        {symbol, rule: str('rule'), date: str('date')});
    }
    case 'portfolio_recap_daily':
    case 'portfolio_recap_weekly':
    case 'portfolio_recap_monthly':
    case 'portfolio_recap_yearly': {
      const mover = (k: string) => {
        const m = (data[k] ?? {}) as Record<string, unknown>;
        return typeof m['symbol'] === 'string' ? `${m['symbol']} (${m['change_percent']} %)` : '-';
      };
      const recap = view('pi-chart-line', str('change').startsWith('-') ? 'info' : 'success', n.type.replace(/_/g, '-').replace('portfolio-', ''), {
        value: str('value'), currency: str('currency'), change: str('change'), change_percent: str('change_percent') || '-',
        from: str('from'), to: str('to'), best: mover('best'), worst: mover('worst'),
      });
      const period = RECAP_PERIODS[n.type.replace('portfolio_recap_', '')];
      return {...recap, link: {path: '/dashboard', query: {period}}};
    }
    default:
      return view('pi-bell', 'info', 'unknown', {});
  }
}
