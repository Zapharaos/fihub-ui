import {TestBed} from '@angular/core/testing';
import {FormControl, FormGroup} from '@angular/forms';
import {Router} from '@angular/router';
import {of, throwError} from 'rxjs';
import {AuthService} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {LanguageService} from '@shared/services/language.service';
import {AuthOtpStore, AuthRequestKey} from '@shared/stores/auth-otp.service';
import {AuthFlowComponent, AuthFlowHandledError} from '@shared/components/auth-flow/auth-flow.component';
import {PasswordComponent} from './password.component';

describe('PasswordComponent (forgotten password)', () => {
  let api: Record<string, jest.Mock>;
  let toast: {showToastSuccess: jest.Mock; showToastWarn: jest.Mock};
  let store: AuthOtpStore;
  let component: PasswordComponent;
  const key = AuthRequestKey.ResetPassword;

  beforeEach(() => {
    api = {
      validateForgottenPasswordOTP: jest.fn(),
      verifyPasswordResetTwoFactor: jest.fn().mockReturnValue(of({request_id: 'final', expires_at: '2999-01-01T00:00:00Z'})),
    };
    toast = {showToastSuccess: jest.fn(), showToastWarn: jest.fn()};
    TestBed.configureTestingModule({providers: [
      PasswordComponent,
      {provide: AuthService, useValue: api},
      {provide: NotificationService, useValue: toast},
      {provide: LanguageService, useValue: {language: {code: 'en'}}},
      {provide: Router, useValue: {navigate: jest.fn().mockResolvedValue(true)}},
    ]});
    component = TestBed.inject(PasswordComponent);
    store = TestBed.inject(AuthOtpStore);
    store.set(key, {identifier: 'u1', currentStepIndex: 1});
    component.authFlow = {restart: jest.fn(), refreshStep: jest.fn()} as unknown as AuthFlowComponent;
  });

  const twoFactorStep = () => component.steps[2];

  it('skips the second factor when two-factor authentication is disabled', async () => {
    api['validateForgottenPasswordOTP'].mockReturnValue(of({request_id: 'final'}));
    await component.steps[1].onSubmit(new FormGroup({otp: new FormControl('123456')}));
    expect(twoFactorStep().skip?.()).toBe(true);
    expect(store.get(key)?.requestID).toBe('final');
  });

  it('asks for the authenticator code when two-factor authentication is enabled', async () => {
    api['validateForgottenPasswordOTP'].mockReturnValue(of({request_id: 'pending', two_factor_required: true}));
    await component.steps[1].onSubmit(new FormGroup({otp: new FormControl('123456')}));
    expect(twoFactorStep().skip?.()).toBe(false);

    await twoFactorStep().onSubmit(new FormGroup({otp: new FormControl('654321')}));
    expect(api['verifyPasswordResetTwoFactor']).toHaveBeenCalledWith(
      {user_id: 'u1', request_id: 'pending', code: '654321'}, 'body', false, expect.anything());
    expect(store.get(key)?.requestID).toBe('final');
    expect(store.get(key)?.twoFactorRequired).toBe(false);
  });

  it('accepts a recovery code', async () => {
    store.set(key, {identifier: 'u1', requestID: 'pending', twoFactorRequired: true, currentStepIndex: 2});
    component['toggleRecoveryCode']();
    expect(twoFactorStep().formConfig.hasRecoveryCode).toBe(true);
    await twoFactorStep().onSubmit(new FormGroup({recovery_code: new FormControl(' abcde-fghjk ')}));
    expect(api['verifyPasswordResetTwoFactor']).toHaveBeenCalledWith(
      {user_id: 'u1', request_id: 'pending', code: 'abcde-fghjk'}, 'body', false, expect.anything());
  });

  it('starts again when the pending request expired', async () => {
    store.set(key, {identifier: 'u1', requestID: 'pending', twoFactorRequired: true, currentStepIndex: 2});
    api['verifyPasswordResetTwoFactor'].mockReturnValue(throwError(() => ({status: 401})));
    await expect(twoFactorStep().onSubmit(new FormGroup({otp: new FormControl('654321')}))).rejects.toBeInstanceOf(AuthFlowHandledError);
    expect(component.authFlow.restart).toHaveBeenCalled();
    expect(toast.showToastWarn).toHaveBeenCalledWith('auth.two-factor.messages.reset-expired');
  });
});
