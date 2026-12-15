import {FormBuilder} from '@angular/forms';
import {of} from 'rxjs';
import {FormService} from '@shared/services/form.service';
import {FormLayoutComponent} from './form-layout.component';

describe('Transactions FormLayoutComponent', () => {
  const broker = {id: 'b1', name: 'Broker'};
  const account = {id: 'acc1', name: 'PEA', broker_id: 'b1', broker};
  const archived = {id: 'acc2', name: 'Old', broker_id: 'b1', broker, archived: true};
  const asset = {id: 'a1', symbol: 'BTC', name: 'Bitcoin', type: 'crypto'};
  let formService: FormService;
  let transactionsService: { createTransaction: jest.Mock, updateTransaction: jest.Mock };
  let transactionStore: { transaction?: unknown, clearTransaction: jest.Mock };
  let router: { navigate: jest.Mock };

  const createComponent = (id?: string) => {
    const fb = new FormBuilder();
    formService = new FormService(fb);
    transactionsService = {
      createTransaction: jest.fn().mockReturnValue(of({})),
      updateTransaction: jest.fn().mockReturnValue(of({})),
    };
    transactionStore = {clearTransaction: jest.fn()};
    router = {navigate: jest.fn().mockResolvedValue(true)};
    const route = {snapshot: {paramMap: {get: () => id ?? null}, queryParamMap: {get: () => null}}};
    const brokerImageService = {
      getAccountsWithImages: jest.fn().mockReturnValue(of([account, archived])),
      getTransactionWithImage: jest.fn(),
    };
    return new FormLayoutComponent(
      route as never, router as never, {showToastSuccess: jest.fn(), showToastError: jest.fn()} as never,
      fb, formService, transactionsService as never, transactionStore as never, brokerImageService as never,
      {back: jest.fn().mockResolvedValue(true)} as never,
    );
  };

  const fill = (values: Record<string, unknown>) => {
    formService.patchValue({
      account: 'acc1', date: new Date(2026, 11, 4, 22, 30), transaction_type: 'BUY', asset,
      quantity: '0,00012345', price: '1 234.5', currency: 'eur', fee: '0.5', ...values,
    });
    formService.getForm().markAsDirty();
  };

  it('should send decimals as strings and the day at midnight UTC', () => {
    const component = createComponent();
    component.ngOnInit();
    fill({notes: '  first buy  '});

    component.submit();

    expect(transactionsService.createTransaction).toHaveBeenCalledWith({
      account_id: 'acc1',
      asset_id: 'a1',
      date: '2026-12-04T00:00:00Z',
      transaction_type: 'BUY',
      quantity: '0.00012345',
      price: '1234.5',
      price_unit: undefined,
      currency: 'EUR',
      fee: '0.5',
      fee_currency: 'EUR',
      notes: 'first buy',
      exclude_from_balance: false,
    });
  });

  it('should submit without asset, quantity, price nor fee', () => {
    const component = createComponent();
    component.ngOnInit();
    fill({asset: null, quantity: '', price: '', fee: '', exclude_from_balance: true});

    component.submit();

    expect(transactionsService.createTransaction).toHaveBeenCalledWith(expect.objectContaining({
      asset_id: undefined, quantity: undefined, price: undefined, fee: '0', exclude_from_balance: true,
    }));
  });

  it('should send the fee currency and the unit price when provided', () => {
    const component = createComponent();
    component.ngOnInit();
    fill({fee_currency: 'bnb', price_unit: '10000000.123456789012345678', notes: ''});

    const input = component.buildInput();
    expect(input.fee_currency).toBe('BNB');
    expect(input.price_unit).toBe('10000000.123456789012345678');
    expect(input.notes).toBeUndefined();
  });

  it('should not submit an invalid form', () => {
    const component = createComponent();
    component.ngOnInit();
    fill({quantity: '1e5', currency: 'EU-R'});

    expect(formService.getForm().get('quantity')?.errors).toEqual({decimal: true});
    expect(formService.getForm().get('currency')?.errors).toEqual({currency: true});
    component.submit();
    expect(transactionsService.createTransaction).not.toHaveBeenCalled();
  });

  it('should reload the transaction in the update form with the right day', () => {
    const component = createComponent('t1');
    transactionStore.transaction = {
      id: 't1', broker, account_id: 'acc2', account: {id: 'acc2', name: 'Old'}, asset, date: '2026-12-04T00:00:00Z', transaction_type: 'DIVIDEND',
      quantity: '0', price: '12.34', price_unit: '0', currency: 'USD', fee: '0', fee_currency: 'USD', notes: 'Q4',
    };
    component.ngOnInit();

    const value = formService.getFormValue();
    expect([value.date.getFullYear(), value.date.getMonth(), value.date.getDate()]).toEqual([2026, 11, 4]);
    expect(value).toEqual(expect.objectContaining({
      account: 'acc2', asset, transaction_type: 'DIVIDEND', quantity: '0', price: '12.34', currency: 'USD', fee_currency: '', notes: 'Q4',
    }));

    // The archived account of the transaction stays selectable
    expect(component.accountGroups[0].items.map(a => a.id)).toEqual(['acc2', 'acc1']);

    // Re-submitting without change keeps the same day
    component.submit();
    expect(transactionsService.updateTransaction).toHaveBeenCalledWith('t1', expect.objectContaining({
      date: '2026-12-04T00:00:00Z', price: '12.34', fee_currency: 'USD',
    }));
  });

  it('should map API errors to the fields', () => {
    const component = createComponent();
    component.ngOnInit();
    component.handleErrors400({name: 'e', message: 'Http failure', error: {message: 'currency-invalid'}});
    expect(formService.getForm().get('currency')?.errors).toEqual({currency: true});
    component.handleErrors400({name: 'e', message: 'asset-invalid'});
    expect(formService.getForm().get('asset')?.errors).toEqual({'submit-invalid': true});
  });
});
