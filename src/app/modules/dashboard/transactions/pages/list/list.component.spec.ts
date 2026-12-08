import {BehaviorSubject, of} from 'rxjs';
import {Params} from '@angular/router';
import {ListComponent} from './list.component';

describe('Transactions ListComponent', () => {
  let queryParams$: BehaviorSubject<Params>;
  let router: { navigate: jest.Mock };
  let brokerImageService: { getAccountsWithImages: jest.Mock, cacheImagesAndGetTransactionsWithImages: jest.Mock };
  let transactionsService: { getTransactionStats: jest.Mock, deleteTransaction: jest.Mock };
  let component: ListComponent;

  const createComponent = (params: Params = {}) => {
    queryParams$ = new BehaviorSubject<Params>(params);
    router = {navigate: jest.fn().mockResolvedValue(true)};
    brokerImageService = {
      getAccountsWithImages: jest.fn().mockReturnValue(of([
        {id: 'acc1', name: 'PEA', broker: {id: 'b1', name: 'Broker 1'}},
        {id: 'acc2', name: 'CTO', broker: {id: 'b1', name: 'Broker 1'}},
      ])),
      cacheImagesAndGetTransactionsWithImages: jest.fn().mockReturnValue(of({
        items: [{id: 't1', asset: {id: 'a1', symbol: 'BTC'}}], total: 42, page: 1, pageSize: 25,
      })),
    };
    transactionsService = {
      getTransactionStats: jest.fn().mockReturnValue(of({currency: 'EUR', totals: {transaction_count: 42}})),
      deleteTransaction: jest.fn().mockReturnValue(of({})),
    };
    const destroyRef = {onDestroy: jest.fn()};
    const translateService = {getCurrentLang: () => 'fr', instant: (key: string) => key};
    const notificationService = {showToastError: jest.fn(), showToastWarn: jest.fn(), showToastSuccess: jest.fn()};
    const confirmService = {showDeleteConfirmation: jest.fn((p: {accept: () => void}) => p.accept())};
    component = new ListComponent(
      notificationService as never,
      brokerImageService as never,
      transactionsService as never,
      {} as never,
      confirmService as never,
      router as never,
      {queryParams: queryParams$.asObservable()} as never,
      destroyRef as never,
      translateService as never,
    );
    component.ngOnInit();
  };

  it('should load the page described by the query params', () => {
    createComponent({page: '2', type: ['BUY', 'SELL'], broker_id: 'b1', account_id: ['acc1', 'acc2'], asset_id: 'a1', from: '2026-01-01', to: '2026-01-31'});

    expect(brokerImageService.cacheImagesAndGetTransactionsWithImages).toHaveBeenCalledWith(expect.objectContaining({
      page: 2, pageSize: 25, brokerId: ['b1'], accountId: ['acc1', 'acc2'], assetId: ['a1'], type: ['BUY', 'SELL'],
      from: '2026-01-01T00:00:00Z', to: '2026-01-31T23:59:59Z', sort: '-date',
    }));
    expect(transactionsService.getTransactionStats).toHaveBeenCalledWith(['b1'], ['acc1', 'acc2'], undefined, '2026-01-01T00:00:00Z', '2026-01-31T23:59:59Z');
    expect(component.totalRecords).toBe(42);
    expect(component.first).toBe(25);
    expect(component.brokers.map(b => b.id)).toEqual(['b1']);
    expect(component.chips.length).toBe(7);
    expect(component.chipLabel({key: 'accountIds', value: 'acc2'})).toBe('CTO');
    expect(component.chipLabel({key: 'assetIds', value: 'a1'})).toBe('BTC');
  });

  it('should reload when the query params change, and the stats only when their filters change', () => {
    createComponent();
    queryParams$.next({search: 'apple'});
    expect(brokerImageService.cacheImagesAndGetTransactionsWithImages).toHaveBeenLastCalledWith(expect.objectContaining({search: 'apple'}));
    expect(transactionsService.getTransactionStats).toHaveBeenCalledTimes(1);
    queryParams$.next({account_id: 'acc1'});
    expect(transactionsService.getTransactionStats).toHaveBeenCalledTimes(2);
  });

  it('should write the drawer filters to the query params', () => {
    createComponent({page: '3'});
    component.onDrawerChange({...component.filters, types: ['DIVIDEND', 'INTEREST'], page: 1});
    expect(router.navigate).toHaveBeenCalledWith([], expect.objectContaining({
      queryParams: {type: ['DIVIDEND', 'INTEREST']},
      replaceUrl: true,
    }));
  });

  it('should remove a chip and clear every filter', () => {
    createComponent({page_size: '50', search: 'x', type: ['FEE', 'BUY']});
    expect(component.filterCount).toBe(3);
    component.removeChip({key: 'types', value: 'FEE'});
    expect(router.navigate).toHaveBeenLastCalledWith([], expect.objectContaining({queryParams: {page_size: '50', search: 'x', type: ['BUY']}}));
    component.clearFilters();
    expect(router.navigate).toHaveBeenLastCalledWith([], expect.objectContaining({queryParams: {page_size: '50'}}));
  });

  it('should write pagination and sort from the lazy table', () => {
    createComponent();
    // Initial lazy load matching the current state: no navigation
    component.onLazyLoad({first: 0, rows: 25, sortField: 'date', sortOrder: -1});
    expect(router.navigate).not.toHaveBeenCalled();

    component.onLazyLoad({first: 50, rows: 25, sortField: 'date', sortOrder: -1});
    expect(router.navigate).toHaveBeenLastCalledWith([], expect.objectContaining({queryParams: {page: '3'}}));

    component.onLazyLoad({first: 50, rows: 25, sortField: 'price', sortOrder: 1});
    expect(router.navigate).toHaveBeenLastCalledWith([], expect.objectContaining({queryParams: {sort: 'price'}}));
  });

  it('should open the detail on row click and reload after a delete from the row menu', () => {
    createComponent();
    const transaction = component.transactions[0];
    component.open(transaction);
    expect(router.navigate).toHaveBeenCalledWith(['/dashboard/transactions', 't1']);

    const deleteItem = component.rowMenu(transaction).find(i => i.icon === 'pi pi-trash');
    deleteItem?.command?.({} as never);
    expect(transactionsService.deleteTransaction).toHaveBeenCalledWith('t1');
    expect(brokerImageService.cacheImagesAndGetTransactionsWithImages).toHaveBeenCalledTimes(2);
  });
});
