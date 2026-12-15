import {TestBed} from '@angular/core/testing';
import {of, throwError} from 'rxjs';
import {TwoFactorService} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {recoveryCodesFile, TwoFactorComponent} from './two-factor.component';

/** Exposes the protected members to the tests */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- protected members reached by name
type Testable = Record<string, any>;

describe('TwoFactorComponent', () => {
  let api: Record<string, jest.Mock>;
  let toast: {showToastSuccess: jest.Mock; showToastError: jest.Mock};
  let component: Testable;

  const create = (enabled: boolean) => {
    api = {
      getTwoFactorStatus: jest.fn().mockReturnValue(of(enabled
        ? {enabled: true, enabled_at: '2026-12-01T00:00:00Z', recovery_codes_remaining: 2}
        : {enabled: false})),
      beginTwoFactorSetup: jest.fn().mockReturnValue(of({secret: 'JBSWY3DPEHPK3PXP', otpauth_uri: 'otpauth://totp/x', qr_code: 'data:image/png;base64,x'})),
      confirmTwoFactorSetup: jest.fn().mockReturnValue(of({recovery_codes: ['aaaaa-bbbbb', 'ccccc-ddddd']})),
      disableTwoFactor: jest.fn().mockReturnValue(of(undefined)),
      regenerateRecoveryCodes: jest.fn().mockReturnValue(of({recovery_codes: ['eeeee-fffff']})),
    };
    toast = {showToastSuccess: jest.fn(), showToastError: jest.fn()};
    TestBed.configureTestingModule({providers: [
      {provide: TwoFactorService, useValue: api}, {provide: NotificationService, useValue: toast},
    ]});
    component = TestBed.runInInjectionContext(() => new TwoFactorComponent()) as unknown as Testable;
    component['ngOnInit']();
  };

  afterEach(() => TestBed.resetTestingModule());

  it('loads the status', () => {
    create(true);
    expect(component['status']()?.enabled).toBe(true);
    expect(component['loading']()).toBe(false);
  });

  it('enables: setup, confirm, then shows the recovery codes once', () => {
    create(false);
    component['beginSetup']();
    expect(component['setup']()?.secret).toBe('JBSWY3DPEHPK3PXP');
    expect(component['groupSecret']('JBSWY3DPEHPK3PXP')).toBe('JBSW Y3DP EHPK 3PXP');

    component['code'] = ' 123456 ';
    component['confirmSetup']();
    expect(api['confirmTwoFactorSetup']).toHaveBeenCalledWith({code: '123456'});
    expect(component['setup']()).toBeNull();
    expect(component['recoveryCodes']()).toEqual(['aaaaa-bbbbb', 'ccccc-ddddd']);
    expect(toast.showToastSuccess).toHaveBeenCalledWith('profile.two-factor.messages.enabled');

    component['closeRecoveryCodes']();
    expect(component['recoveryCodes']()).toBeNull();
    expect(api['getTwoFactorStatus']).toHaveBeenCalledTimes(2);
  });

  it('flags a wrong setup code without leaving the setup', () => {
    create(false);
    component['beginSetup']();
    api['confirmTwoFactorSetup'].mockReturnValue(throwError(() => ({status: 400, error: {message: 'two-factor-code-invalid'}})));
    component['code'] = '000000';
    component['confirmSetup']();
    expect(component['codeError']()).toBe(true);
    expect(component['setup']()).not.toBeNull();
    expect(component['busy']()).toBe(false);
  });

  it('disables with a code', () => {
    create(true);
    component['openPrompt']('disable');
    component['code'] = 'abcde-fghjk';
    component['submitPrompt']();
    expect(api['disableTwoFactor']).toHaveBeenCalledWith({code: 'abcde-fghjk'});
    expect(component['prompt']()).toBeNull();
    expect(toast.showToastSuccess).toHaveBeenCalledWith('profile.two-factor.messages.disabled');
  });

  it('regenerates the recovery codes', () => {
    create(true);
    component['openPrompt']('regenerate');
    component['code'] = '123456';
    component['submitPrompt']();
    expect(api['regenerateRecoveryCodes']).toHaveBeenCalledWith({code: '123456'});
    expect(component['recoveryCodes']()).toEqual(['eeeee-fffff']);
  });

  it('does not submit an empty code', () => {
    create(true);
    component['openPrompt']('disable');
    component['code'] = '   ';
    component['submitPrompt']();
    expect(api['disableTwoFactor']).not.toHaveBeenCalled();
  });

  it('builds the recovery codes file', () => {
    expect(recoveryCodesFile(['a', 'b'])).toContain('a\nb');
  });
});
