import {FormBuilder} from '@angular/forms';
import {of, throwError} from 'rxjs';
import {AccountCredentialsComponent} from './account-credentials.component';

describe('AccountCredentialsComponent', () => {
  let accountsService: { getAccountCredentials: jest.Mock, setAccountCredentials: jest.Mock, deleteAccountCredentials: jest.Mock };
  let notificationService: { showToastSuccess: jest.Mock, showToastError: jest.Mock };
  let component: AccountCredentialsComponent;

  beforeEach(() => {
    accountsService = {
      getAccountCredentials: jest.fn().mockReturnValue(throwError(() => ({status: 404}))),
      setAccountCredentials: jest.fn().mockReturnValue(of({has_credentials: true, hint: '••••1234', updated_at: '2026-12-04T10:00:00Z'})),
      deleteAccountCredentials: jest.fn().mockReturnValue(of(undefined)),
    };
    notificationService = {showToastSuccess: jest.fn(), showToastError: jest.fn()};
    component = new AccountCredentialsComponent(new FormBuilder(), accountsService as never, notificationService as never, {} as never);
    component.accountId = 'acc1';
    component.ngOnChanges({accountId: {} as never});
  });

  it('should treat a 404 as "no credentials" without error', () => {
    expect(component.status).toBeNull();
    expect(notificationService.showToastError).not.toHaveBeenCalled();
  });

  it('should send the keys and reset the form', () => {
    component.form.setValue({api_key: ' key-1234 ', api_secret: 'secret', passphrase: ''});
    component.submit();

    expect(accountsService.setAccountCredentials).toHaveBeenCalledWith('acc1', {
      kind: 'api_key', api_key: 'key-1234', api_secret: 'secret', passphrase: undefined,
    });
    expect(component.form.getRawValue()).toEqual({api_key: '', api_secret: '', passphrase: ''});
    expect(component.status?.has_credentials).toBe(true);
    expect(component.maskedHint).toBe('••••1234');
    component.status = {has_credentials: true, hint: '5678'};
    expect(component.maskedHint).toBe('••••5678');
    // The secrets are not kept anywhere in the component
    expect(JSON.stringify(component.status)).not.toContain('secret');
  });

  it('should reset the form even when the request fails', () => {
    accountsService.setAccountCredentials.mockReturnValue(throwError(() => ({status: 400, error: {message: 'credentials-invalid'}})));
    component.form.setValue({api_key: 'k', api_secret: 's', passphrase: 'p'});
    component.submit();
    expect(component.form.getRawValue()).toEqual({api_key: '', api_secret: '', passphrase: ''});
    expect(notificationService.showToastError).toHaveBeenCalledWith('accounts.credentials.messages.save-invalid');
  });

  it('should not send an incomplete form', () => {
    component.form.setValue({api_key: 'k', api_secret: '', passphrase: ''});
    component.submit();
    expect(accountsService.setAccountCredentials).not.toHaveBeenCalled();
  });

  it('should reset the form when the account changes', () => {
    component.form.setValue({api_key: 'k', api_secret: 's', passphrase: ''});
    component.accountId = 'acc2';
    component.ngOnChanges({accountId: {} as never});
    expect(component.form.getRawValue().api_key).toBe('');
    expect(accountsService.getAccountCredentials).toHaveBeenLastCalledWith('acc2');
  });

  it('should delete the keys', () => {
    component.delete();
    expect(accountsService.deleteAccountCredentials).toHaveBeenCalledWith('acc1');
    expect(component.status?.has_credentials).toBe(false);
  });
});
