import {TestBed} from '@angular/core/testing';
import {of, throwError} from 'rxjs';
import {BankService} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {BankSettingsComponent} from './bank.component';

const PEM = '-----BEGIN PRIVATE KEY-----\nMIIabc\n-----END PRIVATE KEY-----\n';

describe('BankSettingsComponent', () => {
  let bankService: Record<string, jest.Mock>;
  let notifications: {showToastSuccess: jest.Mock; showToastError: jest.Mock};
  let component: BankSettingsComponent;
  const future = new Date(Date.now() + 12 * 86_400_000 - 60_000).toISOString();

  beforeEach(() => {
    bankService = {
      getBankCredentials: jest.fn().mockReturnValue(of({has_credentials: true, application_id: 'app-1', environment: 'production', hint: '••a1'})),
      listBankConnections: jest.fn().mockReturnValue(of([
        {id: 'c1', aspsp_name: 'BNP', status: 'expiring', valid_until: future, accounts_count: 2},
        {id: 'c2', aspsp_name: 'SG', status: 'expired', valid_until: '2020-01-01T00:00:00Z'},
      ])),
      setBankCredentials: jest.fn().mockReturnValue(of({has_credentials: true, application_id: 'app-2', environment: 'sandbox'})),
      deleteBankCredentials: jest.fn().mockReturnValue(of(undefined)),
      renewBankConnection: jest.fn().mockReturnValue(of({url: 'https://bank/renew'})),
      syncBankConnection: jest.fn().mockReturnValue(of({imported: 3, duplicates: 1, connection: {id: 'c1', aspsp_name: 'BNP', status: 'active'}})),
      deleteBankConnection: jest.fn().mockReturnValue(of(undefined)),
    };
    notifications = {showToastSuccess: jest.fn(), showToastError: jest.fn()};
    TestBed.configureTestingModule({providers: [
      {provide: BankService, useValue: bankService}, {provide: NotificationService, useValue: notifications},
    ]});
    component = TestBed.runInInjectionContext(() => new BankSettingsComponent());
    jest.spyOn(component, 'redirect').mockImplementation(() => undefined);
    component.ngOnInit();
  });

  it('loads the credentials status and the connections', () => {
    expect(component.applicationId).toBe('app-1');
    expect(component.environment).toBe('production');
    expect(component.connections().length).toBe(2);
    expect(component.redirectUrl).toMatch(/\/api\/v1\/bank\/callback$/);
  });

  it('shows "expires in N d" or "expired"', () => {
    const [c1, c2] = component.connections();
    expect(component.expiryLabel(c1)).toBe('bank.connections.expires-in');
    expect(component.daysLeft(c1)).toBe(12);
    expect(component.expiryLabel(c2)).toBe('bank.connections.expired');
    expect(component.expiryLabel({})).toBe('bank.connections.no-expiry');
  });

  it('reads the .pem client-side and saves the credentials', async () => {
    expect(component.canSave()).toBe(false);
    await component.loadKey(new Blob([PEM]), 'key.pem');
    expect(component.keyInvalid()).toBe(false);
    component.applicationId = ' app-2 ';
    component.environment = 'sandbox';
    component.saveCredentials();
    expect(bankService['setBankCredentials']).toHaveBeenCalledWith({application_id: 'app-2', private_key: PEM.trim(), environment: 'sandbox'});
    expect(component.privateKey).toBe('');
    expect(notifications.showToastSuccess).toHaveBeenCalledWith('bank.credentials.saved');
  });

  it('rejects a file that is not a private key', async () => {
    await component.loadKey(new Blob(['not a key']), 'x.txt');
    expect(component.keyInvalid()).toBe(true);
    expect(component.canSave()).toBe(false);
  });

  it('shows the backend error code when saving fails', async () => {
    bankService['setBankCredentials'].mockReturnValue(throwError(() => ({status: 400, error: {message: 'bank-credentials-invalid'}})));
    await component.loadKey(new Blob([PEM]), 'key.pem');
    component.saveCredentials();
    expect(notifications.showToastError).toHaveBeenCalledWith('bank.errors.bank-credentials-invalid');
    expect(component.savingCredentials()).toBe(false);
  });

  it('removes the credentials', () => {
    component.removeCredentials();
    expect(component.credentials()).toEqual({has_credentials: false});
  });

  it('renews by redirecting to the bank', () => {
    component.renew(component.connections()[0]);
    expect(bankService['renewBankConnection']).toHaveBeenCalledWith('c1');
    expect(component.redirect).toHaveBeenCalledWith('https://bank/renew');
  });

  it('syncs and updates the connection', () => {
    component.sync(component.connections()[0]);
    expect(component.connections()[0].status).toBe('active');
    expect(notifications.showToastSuccess).toHaveBeenCalledWith('bank.connections.synced', {imported: 3, duplicates: 1});
  });

  it('deletes a connection with the archive option', () => {
    component.askDelete(component.connections()[1]);
    component.archiveAccounts = true;
    component.confirmDelete();
    expect(bankService['deleteBankConnection']).toHaveBeenCalledWith('c2', true);
    expect(component.connections().map(c => c.id)).toEqual(['c1']);
    expect(component.deleting()).toBeNull();
  });
});
