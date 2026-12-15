import {TestBed} from '@angular/core/testing';
import {of} from 'rxjs';
import {AdminService} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {EmailSettingsComponent, toEmailSettingsUpdate} from './email-settings.component';

describe('EmailSettingsComponent', () => {
  const settings = {emails_enabled: true, provider: 'brevo' as const, sender_name: 'Fihub ', sender_email: 'no-reply@example.test', api_key_set: true, source: 'db' as const, app_env: 'production'};

  it('omits an empty api key so the stored one is kept', () => {
    expect(toEmailSettingsUpdate(settings, '  ')).toEqual({emails_enabled: true, provider: 'brevo', sender_name: 'Fihub', sender_email: 'no-reply@example.test'});
    expect(toEmailSettingsUpdate(settings, 'k').api_key).toBe('k');
  });

  it('loads, saves and sends a test email', () => {
    const api = {
      getEmailSettings: jest.fn().mockReturnValue(of(settings)),
      updateEmailSettings: jest.fn().mockReturnValue(of(settings)),
      sendTestEmail: jest.fn().mockReturnValue(of({})),
    };
    const toast = {showToastSuccess: jest.fn(), showToastError: jest.fn()};
    TestBed.configureTestingModule({providers: [
      {provide: AdminService, useValue: api},
      {provide: NotificationService, useValue: toast},
    ]});
    const component = TestBed.runInInjectionContext(() => new EmailSettingsComponent());
    const internals = component as any; // eslint-disable-line @typescript-eslint/no-explicit-any
    component.ngOnInit();
    expect(internals.settings()).toEqual(settings);
    internals.apiKey = 'secret';
    internals.save();
    expect(api.updateEmailSettings).toHaveBeenCalledWith(expect.objectContaining({api_key: 'secret'}));
    expect(internals.apiKey).toBe('');
    internals.test();
    expect(api.sendTestEmail).toHaveBeenCalled();
    expect(toast.showToastSuccess).toHaveBeenCalledWith('admin.email.test-sent');
  });
});
