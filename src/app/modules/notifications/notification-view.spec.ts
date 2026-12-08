import {toNotificationView} from './notification-view';

describe('toNotificationView', () => {
  it('maps known types to keys and params', () => {
    const v = toNotificationView({type: 'broker_linked', data: {broker_name: 'DEGIRO'}});
    expect(v.titleKey).toBe('notifications.types.broker-linked.title');
    expect(v.bodyKey).toBe('notifications.types.broker-linked.body');
    expect(v.params).toEqual({broker_name: 'DEGIRO'});
    expect(v.tone).toBe('success');
  });

  it('maps the new device login with user agent and ip', () => {
    const v = toNotificationView({type: 'login_new_device', data: {user_agent: 'UA', ip_address: '1.2.3.4'}});
    expect(v.params).toEqual({user_agent: 'UA', ip_address: '1.2.3.4'});
    expect(v.tone).toBe('warn');
  });

  it('maps the synchronization outcomes', () => {
    const done = toNotificationView({type: 'sync_completed', data: {account_name: 'Cold', imported: '3'}});
    expect(done.titleKey).toBe('notifications.types.sync-completed.title');
    expect(done.params).toEqual({account_name: 'Cold', imported: '3'});
    expect(done.tone).toBe('success');
    const failed = toNotificationView({type: 'sync_failed', data: {account_name: 'Cold', error_code: 'x'}});
    expect(failed.bodyKey).toBe('notifications.types.sync-failed.body');
    expect(failed.params).toEqual({account_name: 'Cold'});
    expect(failed.tone).toBe('warn');
  });

  it('falls back on unknown types without data', () => {
    const v = toNotificationView({type: 'whatever'});
    expect(v.titleKey).toBe('notifications.types.unknown.title');
    expect(v.icon).toBe('pi-bell');
  });
});
