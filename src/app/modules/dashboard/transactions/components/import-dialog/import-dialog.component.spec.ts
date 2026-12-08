import {TestBed} from '@angular/core/testing';
import {of, throwError} from 'rxjs';
import {TranslateService} from '@ngx-translate/core';
import {TransactionsService} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {IMPORT_MAX_BYTES, ImportDialogComponent} from './import-dialog.component';

describe('ImportDialogComponent', () => {
  let api: { importTransactions: jest.Mock; getTransactionImportTemplate: jest.Mock };
  let notification: { showToastSuccess: jest.Mock; showToastError: jest.Mock };
  let component: ImportDialogComponent;
  let internals: any; // eslint-disable-line @typescript-eslint/no-explicit-any

  const file = (name = 'a.csv', size = 10) => {
    const f = new File(['x'], name);
    Object.defineProperty(f, 'size', {value: size});
    return f;
  };
  const pick = (f: File | null) => internals.onFile({target: {files: f ? [f] : []}} as unknown as Event);

  beforeEach(() => {
    api = {importTransactions: jest.fn(), getTransactionImportTemplate: jest.fn()};
    notification = {showToastSuccess: jest.fn(), showToastError: jest.fn()};
    TestBed.configureTestingModule({
      providers: [
        {provide: TransactionsService, useValue: api},
        {provide: NotificationService, useValue: notification},
        {provide: TranslateService, useValue: {instant: (k: string) => (k.endsWith('date-invalid') ? 'Invalid date' : k), getCurrentLang: () => 'fr'}},
      ],
    });
    component = TestBed.runInInjectionContext(() => new ImportDialogComponent());
    internals = component;
  });

  it('should preview the file with a dry run', () => {
    api.importTransactions.mockReturnValue(of({dry_run: true, valid_rows: 2, rows: []}));
    pick(file());
    expect(api.importTransactions).toHaveBeenCalledWith(expect.any(File), true, true);
    expect(internals.canConfirm()).toBe(true);
  });

  it('should not allow confirming without valid rows or with missing columns', () => {
    api.importTransactions.mockReturnValue(of({valid_rows: 0}));
    pick(file());
    expect(internals.canConfirm()).toBe(false);

    api.importTransactions.mockReturnValue(of({valid_rows: 3, mapping: {missing: ['price']}}));
    pick(file());
    expect(internals.canConfirm()).toBe(false);
  });

  it('should reject a file that is too large without calling the API', () => {
    pick(file('big.csv', IMPORT_MAX_BYTES + 1));
    expect(api.importTransactions).not.toHaveBeenCalled();
    expect(internals.error()).toBe('transactions.import.errors.file-too-large');
  });

  it('should import for real on confirm, then close and notify', () => {
    api.importTransactions.mockReturnValueOnce(of({valid_rows: 1})).mockReturnValueOnce(of({created: 1}));
    const imported = jest.fn();
    component.imported.subscribe(imported);
    component.visible.set(true);
    pick(file());

    internals.confirm();

    expect(api.importTransactions).toHaveBeenLastCalledWith(expect.any(File), false, true);
    expect(notification.showToastSuccess).toHaveBeenCalledWith('transactions.import.success', {count: 1});
    expect(imported).toHaveBeenCalledWith(1);
    expect(component.visible()).toBe(false);
  });

  it('should show a known server error code, else a generic toast', () => {
    api.importTransactions.mockReturnValue(throwError(() => ({status: 400, error: {message: 'import-empty-file'}})));
    pick(file());
    expect(internals.error()).toBeNull();
    expect(notification.showToastError).toHaveBeenCalled();
  });

  it('should label a row error with its field and a fallback to the raw code', () => {
    expect(internals.errorLabel('custom-code', undefined)).toBe('custom-code');
    expect(internals.errorLabel('date-invalid', 'date')).toBe('transactions.import.fields.date: Invalid date');
  });

  it('should reset the state when closed', () => {
    api.importTransactions.mockReturnValue(of({valid_rows: 1}));
    pick(file());
    internals.reset();
    expect(internals.file()).toBeNull();
    expect(internals.result()).toBeNull();
  });
});
