import {TestBed} from '@angular/core/testing';
import {of, throwError} from 'rxjs';
import {TwoFactorService} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {Router} from '@angular/router';
import {recoveryCodesFile} from '@modules/profile/components/two-factor/recovery-codes.component';
import {SecurityComponent} from './security.component';
import {TwoFactorSetupComponent} from './two-factor-setup.component';

/** Exposes the protected members to the tests */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- protected members reached by name
type Testable = Record<string, any>;

describe('Security tab and two-factor setup', () => {
  let api: Record<string, jest.Mock>;
  let toast: {showToastSuccess: jest.Mock; showToastError: jest.Mock};
  let component: Testable;
  let router: {navigate: jest.Mock};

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
    router = {navigate: jest.fn().mockResolvedValue(true)};
    TestBed.configureTestingModule({providers: [
      {provide: TwoFactorService, useValue: api}, {provide: NotificationService, useValue: toast},
      {provide: Router, useValue: router},
    ]});
    component = TestBed.runInInjectionContext(() => new SecurityComponent()) as unknown as Testable;
    component['ngOnInit']();
  };

  afterEach(() => TestBed.resetTestingModule());

  const setupPage = (): Testable => {
    const page = TestBed.runInInjectionContext(() => new TwoFactorSetupComponent()) as unknown as Testable;
    page['ngOnInit']();
    return page;
  };

  it('loads the status and flags few recovery codes', () => {
    create(true);
    expect(component['status']()?.enabled).toBe(true);
    expect(component['loading']()).toBe(false);
    expect(component['lowRecoveryCodes']()).toBe(true);
  });

  it('setup page: link the app, then show the recovery codes once', () => {
    create(false);
    const page = setupPage();
    expect(page['setup']()?.secret).toBe('JBSWY3DPEHPK3PXP');
    expect(page['groupSecret']('JBSWY3DPEHPK3PXP')).toBe('JBSW Y3DP EHPK 3PXP');

    page['onOtpChange']('123456');
    expect(api['confirmTwoFactorSetup']).toHaveBeenCalledWith({code: '123456'});
    expect(page['recoveryCodes']()).toEqual(['aaaaa-bbbbb', 'ccccc-ddddd']);
    expect(page['step']()).toBe(2);
    expect(toast.showToastSuccess).toHaveBeenCalledWith('profile.two-factor.messages.enabled');

    page['finish']();
    expect(router.navigate).toHaveBeenCalledWith(['/profile/security']);
  });

  it('setup page: flags a wrong code and stays on the first step', () => {
    create(false);
    const page = setupPage();
    api['confirmTwoFactorSetup'].mockReturnValue(throwError(() => ({status: 400, error: {message: 'two-factor-code-invalid'}})));
    page['onOtpChange']('000000');
    expect(page['codeError']()).toBe(true);
    expect(page['code']).toBe('');
    expect(page['step']()).toBe(1);
    expect(page['busy']()).toBe(false);
  });

  it('setup page: back to the Security tab when the setup cannot start', () => {
    create(true);
    api['beginTwoFactorSetup'].mockReturnValue(throwError(() => ({status: 409, error: {message: 'two-factor-already-enabled'}})));
    setupPage();
    expect(router.navigate).toHaveBeenCalledWith(['/profile/security']);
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

    component['closeRecoveryCodes']();
    expect(component['recoveryCodes']()).toBeNull();
    expect(api['getTwoFactorStatus']).toHaveBeenCalledTimes(2);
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
