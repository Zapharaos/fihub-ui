import {of, throwError} from 'rxjs';
import {SYNC_POLL_INTERVAL_MS} from './list.component';
import {ListComponent} from './list.component';
import {DeleteConfirmationProps} from '@shared/services/confirm.service';

describe('Accounts ListComponent', () => {
  const account = {id: 'acc1', name: 'PEA', transactions_count: 12, broker: {id: 'b1', name: 'Boursorama'}};
  const archived = {id: 'acc2', name: 'Old', archived: true, broker: {id: 'b1', name: 'Boursorama'}};
  let accountsService: { deleteAccount: jest.Mock, updateAccount: jest.Mock };
  let confirmService: { showDeleteConfirmation: jest.Mock };
  let notificationService: { showToastSuccess: jest.Mock, showToastError: jest.Mock };
  let syncService: { runAccountSync: jest.Mock, getAccountSync: jest.Mock };
  let component: ListComponent;
  const event = {target: null} as unknown as Event;

  beforeEach(() => {
    accountsService = {deleteAccount: jest.fn(), updateAccount: jest.fn().mockReturnValue(of({}))};
    confirmService = {showDeleteConfirmation: jest.fn()};
    notificationService = {showToastSuccess: jest.fn(), showToastError: jest.fn()};
    const brokerImageService = {
      getAccountsWithImages: jest.fn().mockReturnValue(of([account, archived])),
      getBrokersWithImages: jest.fn().mockReturnValue(of([])),
    };
    syncService = {runAccountSync: jest.fn().mockReturnValue(of({status: 'queued'})), getAccountSync: jest.fn()};
    const translateService = {instant: jest.fn((key: string) => `t:${key}`)};
    component = new ListComponent(accountsService as never, brokerImageService as never, notificationService as never,
      confirmService as never, syncService as never, translateService as never);
    component.ngOnInit();
  });

  const lastConfirm = (): DeleteConfirmationProps => confirmService.showDeleteConfirmation.mock.lastCall[0];

  it('should hide the archived accounts by default', () => {
    expect(component.groups[0].items.map(a => a.id)).toEqual(['acc1']);
    expect(component.archivedCount).toBe(1);
    component.onShowArchivedChange(true);
    expect(component.groups[0].items.map(a => a.id)).toEqual(['acc2', 'acc1']);
  });

  it('should only group brokers with several visible accounts', () => {
    const solo = component.rows[0];
    expect(component.isGrouped(solo)).toBe(false);
    expect(component.secondaryText(solo)).toBe('Boursorama');
    component.onShowArchivedChange(true);
    const rows = component.rows;
    expect(rows.every(a => component.isGrouped(a))).toBe(true);
    expect(component.secondaryText(rows[1])).toBe('');
  });

  it('should not repeat the broker name when the account is named after it', () => {
    const named = {id: 'x', name: 'boursorama ', currency: 'EUR', broker: {id: 'b9', name: 'Boursorama'}};
    expect(component.secondaryText(named as never)).toBe('EUR');
  });

  it('should delete an empty account after confirmation', () => {
    accountsService.deleteAccount.mockReturnValue(of(undefined));
    component.onDelete(event, account);
    lastConfirm().accept!();
    expect(accountsService.deleteAccount).toHaveBeenCalledWith('acc1', undefined);
    expect(notificationService.showToastSuccess).toHaveBeenCalledWith('accounts.messages.delete-success', {name: 'PEA'});
  });

  it('should propose the cascade deletion on a 409 account-not-empty', () => {
    accountsService.deleteAccount
      .mockReturnValueOnce(throwError(() => ({status: 409, error: {message: 'account-not-empty'}})))
      .mockReturnValueOnce(of(undefined));

    component.deleteAccount(event, account);

    // Second, explicit confirmation with the number of transactions
    expect(confirmService.showDeleteConfirmation).toHaveBeenCalledTimes(1);
    const props = lastConfirm();
    expect(props.message).toBe('accounts.messages.cascade-confirmation');
    expect(props.messageParams).toEqual({name: 'PEA', count: 12});
    expect(notificationService.showToastError).not.toHaveBeenCalled();
    expect(accountsService.deleteAccount).toHaveBeenCalledTimes(1);

    props.accept!();
    expect(accountsService.deleteAccount).toHaveBeenLastCalledWith('acc1', true);
    expect(notificationService.showToastSuccess).toHaveBeenCalledWith('accounts.messages.delete-success', {name: 'PEA'});
  });

  it('should not loop when the cascade deletion fails', () => {
    accountsService.deleteAccount.mockReturnValue(throwError(() => ({status: 409, error: {message: 'account-not-empty'}})));
    component.deleteAccount(event, account, true);
    expect(confirmService.showDeleteConfirmation).not.toHaveBeenCalled();
    expect(notificationService.showToastError).toHaveBeenCalled();
  });

  it('should archive an account', () => {
    component.toggleArchived(account);
    expect(accountsService.updateAccount).toHaveBeenCalledWith('acc1', expect.objectContaining({archived: true, name: 'PEA'}));
  });

  describe('sync', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => {
      component.ngOnDestroy();
      jest.useRealTimers();
    });

    it('should run a sync, poll while running, then refresh the list', () => {
      const loadSpy = jest.spyOn(component, 'loadAccounts');
      syncService.getAccountSync
        .mockReturnValueOnce(of({running: true}))
        .mockReturnValueOnce(of({running: false, last_run: {status: 'success', imported: 4}}));
      component.runSync(account);
      expect(syncService.runAccountSync).toHaveBeenCalledWith('acc1');
      expect(component.isSyncing(account)).toBe(true);
      // A second click while running does nothing
      component.runSync(account);
      expect(syncService.runAccountSync).toHaveBeenCalledTimes(1);

      jest.advanceTimersByTime(SYNC_POLL_INTERVAL_MS);
      expect(component.isSyncing(account)).toBe(true);
      expect(loadSpy).not.toHaveBeenCalled();
      jest.advanceTimersByTime(SYNC_POLL_INTERVAL_MS);
      expect(component.isSyncing(account)).toBe(false);
      expect(loadSpy).toHaveBeenCalled();
      expect(notificationService.showToastSuccess).toHaveBeenLastCalledWith('accounts.sync.messages.run-success', {name: 'PEA', imported: 4});
      jest.advanceTimersByTime(SYNC_POLL_INTERVAL_MS * 3);
      expect(syncService.getAccountSync).toHaveBeenCalledTimes(2);
    });

    it('should report a failed run with its translated error code', () => {
      syncService.getAccountSync.mockReturnValue(of({running: false, last_run: {status: 'error', error_code: 'credentials-invalid'}}));
      component.runSync(account);
      jest.advanceTimersByTime(SYNC_POLL_INTERVAL_MS);
      expect(notificationService.showToastError).toHaveBeenCalledWith('accounts.sync.messages.run-error',
        {name: 'PEA', error: 't:accounts.sync.errors.credentials-invalid'});
    });

    it('should follow an already running sync on 409 and translate 400 codes', () => {
      syncService.runAccountSync.mockReturnValueOnce(throwError(() => ({status: 409, error: {message: 'sync-already-running'}})));
      component.runSync(account);
      expect(component.isSyncing(account)).toBe(true);
      component.stopPolling('acc1');

      syncService.runAccountSync.mockReturnValueOnce(throwError(() => ({status: 400, error: {message: 'sync-not-configured'}})));
      component.runSync(account);
      expect(component.isSyncing(account)).toBe(false);
      expect(notificationService.showToastError).toHaveBeenCalledWith('accounts.sync.errors.sync-not-configured');
    });
  });
});
