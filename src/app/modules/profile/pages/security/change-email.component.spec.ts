import {TestBed} from '@angular/core/testing';
import {FormControl, FormGroup} from '@angular/forms';
import {Router} from '@angular/router';
import {of, throwError} from 'rxjs';
import {TwoFactorService, UserService} from '@core/api';
import {AuthService} from '@core/services/auth.service';
import {NotificationService} from '@shared/services/notification.service';
import {LanguageService} from '@shared/services/language.service';
import {AuthOtpStore, AuthRequestKey} from '@shared/stores/auth-otp.service';
import {AuthFlowComponent, AuthFlowHandledError} from '@shared/components/auth-flow/auth-flow.component';
import {ChangeEmailComponent, EmailChangeStep} from './change-email.component';

describe('ChangeEmailComponent', () => {
  let api: Record<string, jest.Mock>;
  let auth: {currentUser: unknown};
  let router: {navigate: jest.Mock};
  let store: AuthOtpStore;
  let component: ChangeEmailComponent;

  beforeEach(() => {
    api = {
      generateEmailChangeOTP: jest.fn().mockReturnValue(of({identifier: 'u1', method: 'totp'})),
      validateEmailChangeOTP: jest.fn().mockReturnValue(of({request_id: 'req', expires_at: '2999-01-01T00:00:00Z'})),
      requestEmailChange: jest.fn().mockReturnValue(of({expires_at: '2999-01-01T00:00:00Z'})),
      confirmEmailChange: jest.fn().mockReturnValue(of({email: 'new@test.ut'})),
    };
    auth = {currentUser: {email: 'old@test.ut'}};
    router = {navigate: jest.fn().mockResolvedValue(true)};
    TestBed.configureTestingModule({providers: [
      ChangeEmailComponent,
      {provide: UserService, useValue: api},
      {provide: AuthService, useValue: auth},
      {provide: TwoFactorService, useValue: {getTwoFactorStatus: jest.fn().mockReturnValue(of({enabled: true}))}},
      {provide: NotificationService, useValue: {showToastSuccess: jest.fn(), showToastWarn: jest.fn()}},
      {provide: LanguageService, useValue: {language: {code: 'en'}}},
      {provide: Router, useValue: router},
    ]});
    component = TestBed.inject(ChangeEmailComponent);
    store = TestBed.inject(AuthOtpStore);
    store.reset(AuthRequestKey.ChangeEmailTotp);
  });

  it('checks the identity with the authenticator code, then sends a code to the new address, then changes the email', async () => {
    component.ngOnInit();
    expect(component['method']()).toBe('totp');
    expect(component['step']()).toBe(EmailChangeStep.Verify);

    await component['totpSteps'][0].onSubmit(new FormGroup({otp: new FormControl('123456')}));
    expect(api['validateEmailChangeOTP']).toHaveBeenCalledWith({otp: '123456'});

    store.set(AuthRequestKey.ChangeEmailTotp, {...store.get(AuthRequestKey.ChangeEmailTotp), currentStepIndex: 1});
    expect(component['step']()).toBe(EmailChangeStep.NewAddress);
    await component['totpSteps'][1].onSubmit(new FormGroup({email: new FormControl(' new@test.ut ')}));
    expect(api['requestEmailChange']).toHaveBeenCalledWith({request_id: 'req', email: 'new@test.ut'}, 'en');

    store.set(AuthRequestKey.ChangeEmailTotp, {...store.get(AuthRequestKey.ChangeEmailTotp), currentStepIndex: 2});
    expect(component['step']()).toBe(EmailChangeStep.Confirm);
    expect(component['newEmail']()).toBe('new@test.ut');

    await component['totpSteps'][2].onSubmit(new FormGroup({otp: new FormControl('654321')}));
    expect(api['confirmEmailChange']).toHaveBeenCalledWith({code: '654321'});
    expect(auth.currentUser).toEqual({email: 'new@test.ut'});
    expect(router.navigate).toHaveBeenCalledWith(['/profile/security']);
  });

  it('asks for the email code first when two-factor authentication is disabled', () => {
    component.useMethod('email');
    expect(component['emailSteps']).toHaveLength(4);
    expect(component['emailSteps'][0].formConfig.allowPristineSubmit).toBe(true);
    expect(api['generateEmailChangeOTP']).not.toHaveBeenCalled();
  });

  it('step 3 is not a dead end: another address, or start over', () => {
    component.useMethod('totp');
    const flow = {goToStep: jest.fn(), restart: jest.fn()};
    component.authFlow = flow as unknown as AuthFlowComponent;
    component['changeAddress']();
    expect(flow.goToStep).toHaveBeenCalledWith(1);
    component['backToCode']();
    expect(flow.goToStep).toHaveBeenCalledWith(2);
    component['startOver']();
    expect(flow.restart).toHaveBeenCalled();
  });

  it('starts over when the identity check expired', async () => {
    component.useMethod('totp');
    const flow = {goToStep: jest.fn(), restart: jest.fn()};
    component.authFlow = flow as unknown as AuthFlowComponent;
    api['requestEmailChange'].mockReturnValue(throwError(() => ({status: 404})));
    await expect(component['totpSteps'][1].onSubmit(new FormGroup({email: new FormControl('new@test.ut')})))
      .rejects.toBeInstanceOf(AuthFlowHandledError);
    expect(flow.restart).toHaveBeenCalled();
  });
});
