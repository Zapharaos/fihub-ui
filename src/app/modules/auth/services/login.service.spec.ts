import {TestBed} from '@angular/core/testing';
import {firstValueFrom, of} from 'rxjs';
import {AuthService as JwtAuthService} from '@core/api/api/auth.service';
import {AuthService} from '@core/services/auth.service';
import {LoginService} from './login.service';

describe('LoginService', () => {
  let jwt: Record<string, jest.Mock>;
  let auth: {clearSession: jest.Mock; setLoaded: jest.Mock; loadSession: jest.Mock; currentUser: {email: string}};
  let service: LoginService;

  beforeEach(() => {
    jwt = {getToken: jest.fn(), verifyTwoFactorLogin: jest.fn().mockReturnValue(of({token: 'jwt'}))};
    auth = {
      clearSession: jest.fn(), setLoaded: jest.fn(),
      loadSession: jest.fn().mockReturnValue(of(true)),
      currentUser: {email: 'jane@example.com'},
    };
    TestBed.configureTestingModule({providers: [
      LoginService, {provide: JwtAuthService, useValue: jwt}, {provide: AuthService, useValue: auth},
    ]});
    service = TestBed.inject(LoginService);
  });

  it('logs in directly without two-factor authentication', async () => {
    jwt['getToken'].mockReturnValue(of({token: 'jwt', two_factor_required: false}));
    const result = await firstValueFrom(service.login({email: 'e', password: 'p'}));
    expect(result.user?.email).toBe('jane@example.com');
    expect(result.challengeToken).toBeUndefined();
  });

  it('returns the challenge when a second factor is required, without loading the session', async () => {
    jwt['getToken'].mockReturnValue(of({two_factor_required: true, challenge_token: 'chal'}));
    const result = await firstValueFrom(service.login({email: 'e', password: 'p'}));
    expect(result.challengeToken).toBe('chal');
    expect(auth['loadSession']).not.toHaveBeenCalled();
  });

  it('completes the login with the code', async () => {
    const user = await firstValueFrom(service.verifyTwoFactor('chal', '123456'));
    expect(jwt['verifyTwoFactorLogin']).toHaveBeenCalledWith({challenge_token: 'chal', code: '123456'}, 'body', false, expect.objectContaining({context: expect.anything()}));
    expect(user.email).toBe('jane@example.com');
  });
});
