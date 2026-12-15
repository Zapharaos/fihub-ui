import {TestBed} from '@angular/core/testing';
import {FormControl, FormGroup} from '@angular/forms';
import {Router} from '@angular/router';
import {of} from 'rxjs';
import {AuthService} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {LanguageService} from '@shared/services/language.service';
import {AuthOtpStore, AuthRequestKey} from '@shared/stores/auth-otp.service';
import {TwoFactorService} from '@core/api';
import {ChangePasswordComponent} from './change-password.component';

describe('ChangePasswordComponent', () => {
  let api: Record<string, jest.Mock>;
  let toast: {showToastSuccess: jest.Mock; showToastWarn: jest.Mock};
  let store: AuthOtpStore;
  let component: ChangePasswordComponent;

  beforeEach(() => {
    api = {
      generateChangePasswordOTP: jest.fn(),
      validateChangePasswordOTP: jest.fn().mockReturnValue(of({request_id: 'req', expires_at: '2999-01-01T00:00:00Z'})),
    };
    toast = {showToastSuccess: jest.fn(), showToastWarn: jest.fn()};
    TestBed.configureTestingModule({providers: [
      ChangePasswordComponent,
      {provide: TwoFactorService, useValue: {getTwoFactorStatus: jest.fn().mockReturnValue(of({enabled: true}))}},
      {provide: AuthService, useValue: api},
      {provide: NotificationService, useValue: toast},
      {provide: LanguageService, useValue: {language: {code: 'en'}}},
      {provide: Router, useValue: {navigate: jest.fn().mockResolvedValue(true)}},
    ]});
    component = TestBed.inject(ChangePasswordComponent);
    store = TestBed.inject(AuthOtpStore);
  });

  const otpForm = (otp: string) => new FormGroup({otp: new FormControl(otp)});

  it('picks the authenticator code when two-factor authentication is enabled, without sending anything', () => {
    expect(component['method']()).toBeNull();
    component.ngOnInit();
    expect(component['method']()).toBe('totp');
    expect(api['generateChangePasswordOTP']).not.toHaveBeenCalled();
  });

  it('moves the stepper to the new password once the code is verified', async () => {
    component.useMethod('totp');
    expect(component['step']()).toBe(1);
    store.set(AuthRequestKey.ChangePasswordTotp, {currentStepIndex: 1});
    expect(component['step']()).toBe(2);
  });

  it('uses the email code when two-factor authentication is disabled, only once asked', async () => {
    component.useMethod('email');
    expect(component['method']()).toBe('email');
    expect(api['generateChangePasswordOTP']).not.toHaveBeenCalled();

    api['generateChangePasswordOTP'].mockReturnValue(of({identifier: 'u1', method: 'email', expires_at: '2999-01-01T00:00:00Z'}));
    await component['emailSteps'][0].onSubmit(new FormGroup({}));
    expect(toast.showToastSuccess).toHaveBeenCalledWith('auth.otp-flow.messages.send-success');
    expect(store.get(AuthRequestKey.ChangePassword)?.identifier).toBe('u1');
  });

  it('uses the authenticator code when two-factor authentication is enabled, without any email', async () => {
    component.useMethod('totp');
    expect(component['method']()).toBe('totp');

    api['generateChangePasswordOTP'].mockReturnValue(of({identifier: 'u1', method: 'totp'}));
    await component['totpSteps'][0].onSubmit(otpForm('123456'));
    expect(api['validateChangePasswordOTP']).toHaveBeenCalledWith({identifier: 'u1', otp: '123456'});
    expect(toast.showToastSuccess).not.toHaveBeenCalled();
    expect(store.get(AuthRequestKey.ChangePasswordTotp)?.requestID).toBe('req');
  });

  it('reuses the open request after a mistyped authenticator code (opening one is rate limited)', async () => {
    component.useMethod('totp');
    api['generateChangePasswordOTP'].mockReturnValue(of({identifier: 'u1', method: 'totp', expires_at: '2999-01-01T00:00:00Z'}));
    api['validateChangePasswordOTP'].mockImplementationOnce(() => { throw new Error('two-factor-code-invalid'); });

    await expect(component['totpSteps'][0].onSubmit(otpForm('000000'))).rejects.toThrow();
    await component['totpSteps'][0].onSubmit(otpForm('123456'));
    expect(api['generateChangePasswordOTP']).toHaveBeenCalledTimes(1);
  });
});
