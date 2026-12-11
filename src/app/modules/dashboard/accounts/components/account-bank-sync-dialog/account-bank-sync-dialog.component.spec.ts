import {SimpleChange} from '@angular/core';
import {of, throwError} from 'rxjs';
import {AccountBankSyncDialogComponent} from './account-bank-sync-dialog.component';

describe('AccountBankSyncDialogComponent', () => {
  const connection = {id: 'c1', aspsp_name: 'Mock ASPSP', status: 'active', valid_until: '2027-06-09T14:22:46Z'};
  let bankService: { listBankConnections: jest.Mock, syncBankConnection: jest.Mock };
  let notificationService: { showToastSuccess: jest.Mock, showToastError: jest.Mock };
  let component: AccountBankSyncDialogComponent;

  const open = () => {
    component.account = {id: 'a1', name: 'Courant', bank_connection_id: 'c1'};
    component.visible = true;
    component.ngOnChanges({visible: new SimpleChange(false, true, false)});
  };

  beforeEach(() => {
    bankService = {
      listBankConnections: jest.fn().mockReturnValue(of([{id: 'other'}, connection])),
      syncBankConnection: jest.fn(),
    };
    notificationService = {showToastSuccess: jest.fn(), showToastError: jest.fn()};
    component = new AccountBankSyncDialogComponent(bankService as never, notificationService as never);
  });

  it('loads the connection of the account when opened', () => {
    open();
    expect(component.connection?.aspsp_name).toBe('Mock ASPSP');
    expect(component.canSync).toBe(true);
    expect(component.needsRenewal).toBe(false);
  });

  it('cannot sync an expired connection and asks for a renewal', () => {
    bankService.listBankConnections.mockReturnValue(of([{...connection, status: 'expired'}]));
    open();
    expect(component.canSync).toBe(false);
    expect(component.needsRenewal).toBe(true);
  });

  it('syncs the connection and emits synced', () => {
    open();
    const synced = jest.fn();
    component.synced.subscribe(synced);
    bankService.syncBankConnection.mockReturnValue(of({imported: 2, duplicates: 0, connection: {...connection, last_synced_at: '2026-12-11T15:00:00Z'}}));
    component.syncNow();
    expect(bankService.syncBankConnection).toHaveBeenCalledWith('c1');
    expect(component.connection?.last_synced_at).toBe('2026-12-11T15:00:00Z');
    expect(notificationService.showToastSuccess).toHaveBeenCalledWith('bank.connections.synced', {imported: 2, duplicates: 0});
    expect(synced).toHaveBeenCalled();
  });

  it('shows the bank error of a failed sync', () => {
    open();
    bankService.syncBankConnection.mockReturnValue(throwError(() => ({status: 503})));
    component.syncNow();
    expect(notificationService.showToastError).toHaveBeenCalledWith('bank.errors.provider-unavailable');
    expect(component.syncing).toBe(false);
  });
});
