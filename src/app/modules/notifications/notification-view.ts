import {ModelsNotification} from '@core/api';

export interface NotificationView {
  icon: string;
  tone: 'info' | 'success' | 'warn';
  titleKey: string;
  bodyKey: string;
  params: Record<string, string>;
}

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
  const str = (k: string) => (typeof data[k] === 'string' ? (data[k] as string) : '');
  switch (n.type) {
    case 'login_new_device':
      return view('pi-desktop', 'warn', 'login-new-device', {user_agent: str('user_agent'), ip_address: str('ip_address')});
    case 'password_changed':
      return view('pi-lock', 'warn', 'password-changed', {});
    case 'broker_linked':
      return view('pi-link', 'success', 'broker-linked', {broker_name: str('broker_name')});
    case 'mcp_token_created':
      return view('pi-key', 'info', 'mcp-token-created', {name: str('name')});
    case 'sync_completed':
      return view('pi-sync', 'success', 'sync-completed', {account_name: str('account_name'), imported: str('imported')});
    case 'sync_failed':
      return view('pi-exclamation-triangle', 'warn', 'sync-failed', {account_name: str('account_name')});
    default:
      return view('pi-bell', 'info', 'unknown', {});
  }
}
