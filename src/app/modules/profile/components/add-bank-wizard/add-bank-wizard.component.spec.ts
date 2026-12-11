import {TestBed} from '@angular/core/testing';
import {of, throwError} from 'rxjs';
import {BankService} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {AddBankWizardComponent} from './add-bank-wizard.component';

describe('AddBankWizardComponent', () => {
  let bankService: {listBankASPSPs: jest.Mock; startBankConnection: jest.Mock};
  let notifications: {showToastError: jest.Mock};
  let component: AddBankWizardComponent;

  beforeEach(() => {
    bankService = {
      listBankASPSPs: jest.fn().mockReturnValue(of([
        {name: 'Nordea', country: 'FI', bic: 'NDEAFIHH'}, {name: 'BNP Paribas', country: 'FR', bic: 'BNPAFRPP', beta: true},
      ])),
      startBankConnection: jest.fn().mockReturnValue(of({url: 'https://bank.example/auth', connection_id: 'c1'})),
    };
    notifications = {showToastError: jest.fn()};
    TestBed.configureTestingModule({providers: [
      {provide: BankService, useValue: bankService}, {provide: NotificationService, useValue: notifications},
    ]});
    component = TestBed.runInInjectionContext(() => new AddBankWizardComponent());
    jest.spyOn(component, 'redirect').mockImplementation(() => undefined);
  });

  it('loads the banks of the default country on show, sorted', () => {
    component.onShow();
    expect(bankService.listBankASPSPs).toHaveBeenCalledWith('FR');
    expect(component.banks().map(b => b.name)).toEqual(['BNP Paribas', 'Nordea']);
    expect(component.loading()).toBe(false);
  });

  it('filters by name or BIC', () => {
    component.selectCountry('FR');
    component.query.set('bnpa');
    expect(component.filtered().map(b => b.name)).toEqual(['BNP Paribas']);
    component.query.set('nord');
    expect(component.filtered().map(b => b.name)).toEqual(['Nordea']);
  });

  it('starts the connection and redirects to the bank', () => {
    component.selectCountry('FR');
    component.connect({name: 'BNP Paribas', country: 'FR'});
    expect(bankService.startBankConnection).toHaveBeenCalledWith({aspsp_name: 'BNP Paribas', aspsp_country: 'FR'});
    expect(component.redirect).toHaveBeenCalledWith('https://bank.example/auth');
  });

  it('shows the error when the connection fails', () => {
    bankService.startBankConnection.mockReturnValue(throwError(() => ({status: 400, error: {message: 'bank-credentials-missing'}})));
    component.selectCountry('FR');
    component.connect({name: 'BNP Paribas', country: 'FR'});
    expect(notifications.showToastError).toHaveBeenCalledWith('bank.errors.bank-credentials-missing');
    expect(component.connecting()).toBeNull();
  });

  it('shows the error when the bank list fails', () => {
    bankService.listBankASPSPs.mockReturnValue(throwError(() => ({status: 503})));
    component.selectCountry('DE');
    expect(notifications.showToastError).toHaveBeenCalledWith('bank.errors.provider-unavailable');
    expect(component.loading()).toBe(false);
  });
});
