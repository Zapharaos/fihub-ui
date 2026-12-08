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

  it('falls back on unknown types without data', () => {
    const v = toNotificationView({type: 'whatever'});
    expect(v.titleKey).toBe('notifications.types.unknown.title');
    expect(v.icon).toBe('pi-bell');
  });
});
