import {of, throwError} from 'rxjs';
import {ListComponent} from './list.component';
import {DeleteConfirmationProps} from '@shared/services/confirm.service';

describe('Accounts ListComponent', () => {
  const account = {id: 'acc1', name: 'PEA', transactions_count: 12, broker: {id: 'b1', name: 'Boursorama'}};
  const archived = {id: 'acc2', name: 'Old', archived: true, broker: {id: 'b1', name: 'Boursorama'}};
  let accountsService: { deleteAccount: jest.Mock, updateAccount: jest.Mock };
  let confirmService: { showDeleteConfirmation: jest.Mock };
  let notificationService: { showToastSuccess: jest.Mock, showToastError: jest.Mock };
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
    component = new ListComponent(accountsService as never, brokerImageService as never, notificationService as never, confirmService as never);
    component.ngOnInit();
  });

  const lastConfirm = (): DeleteConfirmationProps => confirmService.showDeleteConfirmation.mock.lastCall[0];

  it('should hide the archived accounts by default', () => {
    expect(component.groups[0].items.map(a => a.id)).toEqual(['acc1']);
    expect(component.archivedCount).toBe(1);
    component.onShowArchivedChange(true);
    expect(component.groups[0].items.map(a => a.id)).toEqual(['acc2', 'acc1']);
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
});
