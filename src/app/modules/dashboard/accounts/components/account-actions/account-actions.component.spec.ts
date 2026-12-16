import {SimpleChange} from '@angular/core';
import {of, throwError} from 'rxjs';
import {AccountActionsComponent, SYNC_POLL_INTERVAL_MS} from './account-actions.component';
import {DeleteConfirmationProps} from '@shared/services/confirm.service';

describe('AccountActionsComponent', () => {
  const account = {id: 'acc1', name: 'PEA', transactions_count: 12, sync_provider: 'binance', broker: {id: 'b1', name: 'Boursorama'}};
  let accountsService: { deleteAccount: jest.Mock, updateAccount: jest.Mock };
  let confirmService: { showDeleteConfirmation: jest.Mock };
  let notificationService: { showToastSuccess: jest.Mock, showToastError: jest.Mock };
  let syncService: { runAccountSync: jest.Mock, getAccountSync: jest.Mock };
  let bankService: { syncBankConnection: jest.Mock };
  let router: { navigate: jest.Mock };
  let component: AccountActionsComponent;
  let changed: jest.Mock;
  let deleted: jest.Mock;
  const event = {target: null} as unknown as Event;

  const setAccount = (a: object, mode: 'row' | 'header' = 'row') => {
    component.account = a as never;
    component.mode = mode;
    component.ngOnChanges({account: new SimpleChange(null, a, true)});
  };

  beforeEach(() => {
    accountsService = {deleteAccount: jest.fn(), updateAccount: jest.fn().mockReturnValue(of({}))};
    confirmService = {showDeleteConfirmation: jest.fn()};
    notificationService = {showToastSuccess: jest.fn(), showToastError: jest.fn()};
    syncService = {runAccountSync: jest.fn().mockReturnValue(of({status: 'queued'})), getAccountSync: jest.fn()};
    bankService = {syncBankConnection: jest.fn()};
    router = {navigate: jest.fn()};
    const brokerImageService = {getBrokersWithImages: jest.fn().mockReturnValue(of([]))};
    const translateService = {instant: jest.fn((key: string) => `t:${key}`)};
    component = new AccountActionsComponent(accountsService as never, syncService as never, bankService as never,
      brokerImageService as never, notificationService as never, confirmService as never, translateService as never, router as never);
    changed = jest.fn();
    deleted = jest.fn();
    component.changed.subscribe(changed);
    component.deleted.subscribe(deleted);
    setAccount(account);
  });

  afterEach(() => component.ngOnDestroy());

  const lastConfirm = (): DeleteConfirmationProps => confirmService.showDeleteConfirmation.mock.lastCall[0];
  const labels = () => component.menu.filter(i => !i.separator).map(i => i.label);

  describe('menu', () => {
    it('row mode has view / import / transactions / export, header mode does not', () => {
      expect(labels()).toEqual(['t:actions.view', 't:actions.edit', 't:accounts.sync.settings', 't:accounts.actions.import',
        't:accounts.actions.transactions', 't:transactions.export.button', 't:accounts.actions.archive', 't:actions.delete']);
      setAccount(account, 'header');
      expect(labels()).toEqual(['t:actions.edit', 't:accounts.sync.settings', 't:accounts.actions.archive', 't:actions.delete']);
    });

    it('opens the bank connection dialog instead of the sync settings for a bank-linked account', () => {
      setAccount({...account, sync_provider: null, bank_connection_id: 'c1'});
      expect(labels()).toContain('t:accounts.bank-sync.menu');
      expect(labels()).not.toContain('t:accounts.sync.settings');
      component.openSync();
      expect(component.bankDialogVisible).toBe(true);
      expect(component.syncDialogVisible).toBe(false);
    });

    it('opens the API-key sync settings otherwise', () => {
      component.openSync();
      expect(component.syncDialogVisible).toBe(true);
      expect(component.bankOpened).toBe(false);
    });
  });

  it('should delete an empty account after confirmation', () => {
    accountsService.deleteAccount.mockReturnValue(of(undefined));
    component.onDelete(event);
    lastConfirm().accept!();
    expect(accountsService.deleteAccount).toHaveBeenCalledWith('acc1', undefined);
    expect(notificationService.showToastSuccess).toHaveBeenCalledWith('accounts.messages.delete-success', {name: 'PEA'});
    expect(deleted).toHaveBeenCalled();
  });

  it('should propose the cascade deletion on a 409 account-not-empty', () => {
    accountsService.deleteAccount
      .mockReturnValueOnce(throwError(() => ({status: 409, error: {message: 'account-not-empty'}})))
      .mockReturnValueOnce(of(undefined));

    component.deleteAccount(event);

    expect(confirmService.showDeleteConfirmation).toHaveBeenCalledTimes(1);
    const props = lastConfirm();
    expect(props.message).toBe('accounts.messages.cascade-confirmation');
    expect(props.messageParams).toEqual({name: 'PEA', count: 12});
    expect(notificationService.showToastError).not.toHaveBeenCalled();

    props.accept!();
    expect(accountsService.deleteAccount).toHaveBeenLastCalledWith('acc1', true);
    expect(deleted).toHaveBeenCalled();
  });

  it('should not loop when the cascade deletion fails', () => {
    accountsService.deleteAccount.mockReturnValue(throwError(() => ({status: 409, error: {message: 'account-not-empty'}})));
    component.deleteAccount(event, true);
    expect(confirmService.showDeleteConfirmation).not.toHaveBeenCalled();
    expect(notificationService.showToastError).toHaveBeenCalled();
  });

  it('should archive an account', () => {
    component.toggleArchived();
    expect(accountsService.updateAccount).toHaveBeenCalledWith('acc1', expect.objectContaining({archived: true, name: 'PEA'}));
    expect(changed).toHaveBeenCalled();
  });

  describe('sync', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('should run a sync, poll while running, then ask for a refresh', () => {
      syncService.getAccountSync
        .mockReturnValueOnce(of({running: true}))
        .mockReturnValueOnce(of({running: false, last_run: {status: 'success', imported: 4}}));
      component.runSync();
      expect(syncService.runAccountSync).toHaveBeenCalledWith('acc1');
      expect(component.syncing).toBe(true);
      component.runSync();
      expect(syncService.runAccountSync).toHaveBeenCalledTimes(1);

      jest.advanceTimersByTime(SYNC_POLL_INTERVAL_MS);
      expect(changed).not.toHaveBeenCalled();
      jest.advanceTimersByTime(SYNC_POLL_INTERVAL_MS);
      expect(component.syncing).toBe(false);
      expect(changed).toHaveBeenCalled();
      expect(notificationService.showToastSuccess).toHaveBeenLastCalledWith('accounts.sync.messages.run-success', {name: 'PEA', imported: 4});
      jest.advanceTimersByTime(SYNC_POLL_INTERVAL_MS * 3);
      expect(syncService.getAccountSync).toHaveBeenCalledTimes(2);
    });

    it('should report a failed run with its translated error code', () => {
      syncService.getAccountSync.mockReturnValue(of({running: false, last_run: {status: 'error', error_code: 'credentials-invalid'}}));
      component.runSync();
      jest.advanceTimersByTime(SYNC_POLL_INTERVAL_MS);
      expect(notificationService.showToastError).toHaveBeenCalledWith('accounts.sync.messages.run-error',
        {name: 'PEA', error: 't:accounts.sync.errors.credentials-invalid'});
    });

    it('should follow an already running sync on 409 and translate 400 codes', () => {
      syncService.runAccountSync.mockReturnValueOnce(throwError(() => ({status: 409, error: {message: 'sync-already-running'}})));
      component.runSync();
      expect(component.syncing).toBe(true);
      component.stopPolling();

      syncService.runAccountSync.mockReturnValueOnce(throwError(() => ({status: 400, error: {message: 'sync-not-configured'}})));
      component.runSync();
      expect(component.syncing).toBe(false);
      expect(notificationService.showToastError).toHaveBeenCalledWith('accounts.sync.errors.sync-not-configured');
    });

    it('resumes the polling of a sync started elsewhere', () => {
      syncService.getAccountSync.mockReturnValue(of({running: true}));
      setAccount({...account, last_sync_status: 'running'});
      expect(component.syncing).toBe(true);
    });
  });

  describe('bank-linked account', () => {
    const linked = {...account, sync_provider: null, bank_connection_id: 'c1'};
    beforeEach(() => setAccount(linked));

    it('syncs through the bank connection, not the sync workers', () => {
      bankService.syncBankConnection.mockReturnValue(of({imported: 3, duplicates: 1}));
      expect(component.canSync).toBe(true);
      component.runSync();
      expect(bankService.syncBankConnection).toHaveBeenCalledWith('c1');
      expect(syncService.runAccountSync).not.toHaveBeenCalled();
      expect(notificationService.showToastSuccess).toHaveBeenCalledWith('bank.connections.synced', {imported: 3, duplicates: 1});
      expect(changed).toHaveBeenCalled();
      expect(component.syncing).toBe(false);
    });

    it('reports a bank error', () => {
      bankService.syncBankConnection.mockReturnValue(throwError(() => ({status: 400, error: {message: 'bank-session-expired'}})));
      component.runSync();
      expect(notificationService.showToastError).toHaveBeenCalledWith('bank.errors.bank-session-expired');
      expect(changed).not.toHaveBeenCalled();
    });

    it('never polls the sync workers', () => {
      setAccount({...linked, last_sync_status: 'running'});
      expect(component.syncing).toBe(false);
    });
  });
});
