import {of, throwError} from 'rxjs';
import {AccountSyncDialogComponent} from './account-sync-dialog.component';

describe('AccountSyncDialogComponent', () => {
  const providers = [
    {id: 'binance', name: 'Binance', account_types: ['exchange'], config: {needs_credentials: true}, available: true},
    {id: 'bitcoin', name: 'Bitcoin', account_types: ['wallet'], config: {needs_addresses: true}, available: true},
    {id: 'ethereum', name: 'Ethereum', account_types: ['wallet'], config: {needs_addresses: true}, available: false},
  ];
  let syncService: Record<string, jest.Mock>;
  let notificationService: { showToastSuccess: jest.Mock, showToastError: jest.Mock };
  let component: AccountSyncDialogComponent;

  const open = (account: object) => {
    component.account = account as never;
    component.visible = true;
    component.ngOnChanges({visible: {} as never});
  };

  beforeEach(() => {
    syncService = {
      listSyncProviders: jest.fn().mockReturnValue(of(providers)),
      getAccountSync: jest.fn().mockReturnValue(of({provider: null, config: {}, auto_sync: false, running: false})),
      setAccountSync: jest.fn().mockImplementation((_id, input) => of({...input, running: false})),
      deleteAccountSync: jest.fn().mockReturnValue(of(undefined)),
      testAccountSync: jest.fn().mockReturnValue(of({ok: true})),
      listAccountSyncRuns: jest.fn().mockReturnValue(of({items: [{id: 'r1'}], total: 25})),
      listAccountBalances: jest.fn().mockReturnValue(of([{quantity: '1.5'}])),
    };
    notificationService = {showToastSuccess: jest.fn(), showToastError: jest.fn()};
    component = new AccountSyncDialogComponent(syncService as never, notificationService as never, {} as never);
  });

  it('should only propose the providers of the account type, unavailable ones disabled', () => {
    open({id: 'w1', type: 'wallet'});
    expect(component.compatibleProviders.map(p => [p.id, p.disabled])).toEqual([['bitcoin', false], ['ethereum', true]]);
  });

  it('should validate and save the addresses of a wallet provider', () => {
    const saved = jest.fn();
    component.saved.subscribe(saved);
    open({id: 'w1', type: 'wallet'});
    component.onProviderChange('bitcoin');
    expect(component.canSave).toBe(false);
    component.newAddress = ' 0xnope ';
    component.addAddress();
    expect(component.invalidAddresses).toEqual(['0xnope']);
    expect(component.canSave).toBe(false);
    component.removeAddress(0);
    component.newAddress = 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq';
    component.addAddress();
    component.autoSync = true;
    expect(component.canSave).toBe(true);
    component.save();
    expect(syncService['setAccountSync']).toHaveBeenCalledWith('w1', {
      provider: 'bitcoin', config: {addresses: ['bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq']}, auto_sync: true,
    });
    expect(saved).toHaveBeenCalled();
  });

  it('should require API keys for binance', () => {
    open({id: 'e1', type: 'exchange', has_credentials: false});
    component.onProviderChange('binance');
    expect(component.needsCredentials).toBe(true);
    expect(component.canSave).toBe(false);
    component.account = {id: 'e1', type: 'exchange', has_credentials: true};
    expect(component.canSave).toBe(true);
  });

  it('should show the translated backend error on save', () => {
    syncService['setAccountSync'].mockReturnValue(throwError(() => ({status: 400, error: {message: 'address-invalid'}})));
    open({id: 'w1', type: 'wallet'});
    component.onProviderChange('bitcoin');
    component.addresses = ['bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq'];
    component.save();
    expect(component.formError).toBe('accounts.sync.errors.address-invalid');
  });

  it('should test the connection', () => {
    open({id: 'e1', type: 'exchange'});
    component.test();
    expect(component.testResult).toEqual({ok: true});
    syncService['testAccountSync'].mockReturnValue(throwError(() => ({status: 400, error: {message: 'key-not-read-only'}})));
    component.test();
    expect(component.testResult).toEqual({ok: false, code: 'accounts.sync.errors.key-not-read-only'});
  });

  it('should disable the sync', () => {
    syncService['getAccountSync'].mockReturnValue(of({provider: 'bitcoin', config: {addresses: ['1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa']}, auto_sync: true}));
    open({id: 'w1', type: 'wallet'});
    expect(component.addresses.length).toBe(1);
    component.disable();
    expect(syncService['deleteAccountSync']).toHaveBeenCalledWith('w1');
    expect(component.provider).toBeNull();
    expect(component.addresses).toEqual([]);
  });

  it('should load the runs page by page and the balances', () => {
    open({id: 'w1', type: 'wallet'});
    component.loadRuns({first: 10, rows: 10});
    expect(syncService['listAccountSyncRuns']).toHaveBeenCalledWith('w1', undefined, undefined, undefined, undefined, undefined, 2, 10);
    expect(component.runsTotal).toBe(25);
    component.onTabChange('balances');
    expect(component.balances).toEqual([{quantity: '1.5'}]);
  });
});
