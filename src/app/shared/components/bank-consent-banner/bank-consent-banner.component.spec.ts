import {PLATFORM_ID} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {of, throwError} from 'rxjs';
import {BankService} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {BANK_BANNER_DISMISSED_KEY, BankConsentBannerComponent} from './bank-consent-banner.component';

describe('BankConsentBannerComponent', () => {
  let bankService: {listBankConnections: jest.Mock; renewBankConnection: jest.Mock};
  let notifications: {showToastError: jest.Mock};

  function create(platform = 'browser') {
    TestBed.configureTestingModule({providers: [
      {provide: BankService, useValue: bankService}, {provide: NotificationService, useValue: notifications},
      {provide: PLATFORM_ID, useValue: platform},
    ]});
    const c = TestBed.runInInjectionContext(() => new BankConsentBannerComponent());
    jest.spyOn(c, 'redirect').mockImplementation(() => undefined);
    c.ngOnInit();
    return c;
  }

  beforeEach(() => {
    sessionStorage.clear();
    bankService = {
      listBankConnections: jest.fn().mockReturnValue(of([
        {id: 'c1', aspsp_name: 'BNP', status: 'expiring', valid_until: new Date(Date.now() + 5 * 86_400_000).toISOString()},
        {id: 'c2', aspsp_name: 'SG', status: 'active'},
      ])),
      renewBankConnection: jest.fn().mockReturnValue(of({url: 'https://bank/renew'})),
    };
    notifications = {showToastError: jest.fn()};
  });

  it('is visible when a connection is expiring', () => {
    const c = create();
    expect(c.visible()).toBe(true);
    expect(c.attention().map(x => x.id)).toEqual(['c1']);
    expect(c.expired()).toBe(false);
    expect(c.days(c.attention()[0])).toBe(5);
  });

  it('is hidden when every connection is fine or on error', () => {
    bankService.listBankConnections.mockReturnValue(of([{id: 'c2', status: 'active'}]));
    expect(create().visible()).toBe(false);
    TestBed.resetTestingModule();
    bankService.listBankConnections.mockReturnValue(throwError(() => ({status: 500})));
    expect(create().visible()).toBe(false);
  });

  it('reconnects through the renew endpoint', () => {
    const c = create();
    c.reconnect(c.attention()[0]);
    expect(bankService.renewBankConnection).toHaveBeenCalledWith('c1');
    expect(c.redirect).toHaveBeenCalledWith('https://bank/renew');
  });

  it('stays dismissed for the session', () => {
    const c = create();
    c.dismiss();
    expect(c.visible()).toBe(false);
    expect(sessionStorage.getItem(BANK_BANNER_DISMISSED_KEY)).toBe('1');
    TestBed.resetTestingModule();
    bankService.listBankConnections.mockClear();
    create();
    expect(bankService.listBankConnections).not.toHaveBeenCalled();
  });

  it('does nothing on the server', () => {
    create('server');
    expect(bankService.listBankConnections).not.toHaveBeenCalled();
  });
});
