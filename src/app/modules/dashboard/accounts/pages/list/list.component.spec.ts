import {of} from 'rxjs';
import {ListComponent} from './list.component';

describe('Accounts ListComponent', () => {
  const account = {id: 'acc1', name: 'PEA', transactions_count: 12, broker: {id: 'b1', name: 'Boursorama'}};
  const archived = {id: 'acc2', name: 'Old', archived: true, broker: {id: 'b1', name: 'Boursorama'}};
  let notificationService: { showToastSuccess: jest.Mock, showToastError: jest.Mock };
  let component: ListComponent;

  beforeEach(() => {
    notificationService = {showToastSuccess: jest.fn(), showToastError: jest.fn()};
    const brokerImageService = {
      getAccountsWithImages: jest.fn().mockReturnValue(of([account, archived])),
      getBrokersWithImages: jest.fn().mockReturnValue(of([])),
    };
    const translateService = {instant: jest.fn((key: string) => `t:${key}`)};
    component = new ListComponent(brokerImageService as never, notificationService as never, translateService as never);
    component.ngOnInit();
  });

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

  it('should show the bank connection of a bank-linked account and count it as synced', () => {
    const linked = {id: 'acc3', name: 'Courant', bank_connection_id: 'c1', broker: {id: 'b2', name: 'Bank'}};
    component.connections = new Map([['c1', {id: 'c1', aspsp_name: 'Mock ASPSP', status: 'active'}]]);
    expect(component.connection(linked as never)?.aspsp_name).toBe('Mock ASPSP');
    expect(component.isSynced(linked as never)).toBe(true);
    expect(component.isSynced(account as never)).toBe(false);
  });

  it('should track the running syncs reported by the row actions', () => {
    component.onSyncingChange(account as never, true);
    expect(component.isSyncing(account as never)).toBe(true);
    component.onSyncingChange(account as never, false);
    expect(component.isSyncing(account as never)).toBe(false);
  });

  describe('bank return', () => {
    const make = (params: Record<string, string>) => {
      const router = {navigate: jest.fn()};
      const route = {snapshot: {queryParamMap: {get: (k: string) => params[k] ?? null}}};
      const c = new ListComponent({} as never, notificationService as never, {} as never, undefined, router as never, route as never);
      c.handleBankReturn();
      return router;
    };

    it('shows a success toast and cleans the URL', () => {
      const router = make({bank: 'connected'});
      expect(notificationService.showToastSuccess).toHaveBeenCalledWith('bank.return.connected');
      expect(router.navigate).toHaveBeenCalledWith([], expect.objectContaining({queryParams: {bank: null, reason: null}, replaceUrl: true}));
    });

    it('shows the error reason', () => {
      make({bank: 'error', reason: 'bank-state-invalid'});
      expect(notificationService.showToastError).toHaveBeenCalledWith('bank.errors.bank-state-invalid', undefined, 'bank.return.error');
    });

    it('does nothing without the parameter', () => {
      expect(make({}).navigate).not.toHaveBeenCalled();
    });
  });
});

