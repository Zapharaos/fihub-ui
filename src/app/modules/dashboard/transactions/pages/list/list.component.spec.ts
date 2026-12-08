import {BehaviorSubject, of} from 'rxjs';
import {HttpHeaders, HttpResponse} from '@angular/common/http';
import {Params} from '@angular/router';
import {exportFilename, ListComponent} from './list.component';

describe('Transactions ListComponent', () => {
  let queryParams$: BehaviorSubject<Params>;
  let router: { navigate: jest.Mock };
  let brokerImageService: { getAccountsWithImages: jest.Mock, cacheImagesAndGetTransactionsWithImages: jest.Mock };
  let transactionsService: { exportTransactions: jest.Mock };
  let assetService: { getAsset: jest.Mock };
  let component: ListComponent;
  let notificationService: { showToastError: jest.Mock, showToastWarn: jest.Mock };

  const createComponent = (params: Params = {}) => {
    queryParams$ = new BehaviorSubject<Params>(params);
    router = {navigate: jest.fn().mockResolvedValue(true)};
    brokerImageService = {
      getAccountsWithImages: jest.fn().mockReturnValue(of([{id: 'acc1', name: 'PEA', broker: {id: 'b1', name: 'Broker 1'}}])),
      cacheImagesAndGetTransactionsWithImages: jest.fn().mockReturnValue(of({items: [{id: 't1'}], total: 42, page: 1, pageSize: 25})),
    };
    transactionsService = {exportTransactions: jest.fn()};
    assetService = {getAsset: jest.fn().mockReturnValue(of({id: 'a1', symbol: 'BTC', name: 'Bitcoin'}))};
    const destroyRef = {onDestroy: jest.fn()};
    const document = {createElement: jest.fn(), body: {appendChild: jest.fn()}};
    const translateService = {getCurrentLang: () => 'fr'};
    notificationService = {showToastError: jest.fn(), showToastWarn: jest.fn()};
    component = new ListComponent(
      notificationService as never,
      brokerImageService as never,
      transactionsService as never,
      assetService as never,
      {} as never,
      router as never,
      {queryParams: queryParams$.asObservable()} as never,
      destroyRef as never,
      document as never,
      translateService as never,
    );
    component.ngOnInit();
  };

  it('should load the page described by the query params', () => {
    createComponent({page: '2', type: ['BUY', 'SELL'], broker_id: 'b1', account_id: 'acc1', asset_id: 'a1', from: '2026-01-01', to: '2026-01-31'});

    expect(brokerImageService.cacheImagesAndGetTransactionsWithImages).toHaveBeenCalledWith(expect.objectContaining({
      page: 2, pageSize: 25, brokerId: 'b1', accountId: 'acc1', assetId: 'a1', type: ['BUY', 'SELL'],
      from: '2026-01-01T00:00:00Z', to: '2026-01-31T23:59:59Z', sort: '-date',
    }));
    expect(component.totalRecords).toBe(42);
    expect(component.first).toBe(25);
    expect(component.selectedAccountId).toBe('acc1');
    expect(component.accountGroups[0].items[0].id).toBe('acc1');
    expect(component.selectedAsset?.symbol).toBe('BTC');
    expect(component.dateRange?.length).toBe(2);
  });

  it('should reload when the query params change', () => {
    createComponent();
    queryParams$.next({search: 'apple'});
    expect(brokerImageService.cacheImagesAndGetTransactionsWithImages).toHaveBeenLastCalledWith(expect.objectContaining({search: 'apple'}));
  });

  it('should write the filters to the query params and go back to the first page', () => {
    createComponent({page: '3'});
    component.onTypesChange(['DIVIDEND', 'INTEREST']);
    expect(router.navigate).toHaveBeenCalledWith([], expect.objectContaining({
      queryParams: {type: ['DIVIDEND', 'INTEREST']},
      replaceUrl: true,
    }));

    component.onAccountChange('acc1');
    expect(router.navigate).toHaveBeenLastCalledWith([], expect.objectContaining({queryParams: {account_id: 'acc1'}}));

    component.onAssetChange({id: 'a9'});
    expect(router.navigate).toHaveBeenLastCalledWith([], expect.objectContaining({queryParams: {asset_id: 'a9'}}));
  });

  it('should write the period once both dates are selected', () => {
    createComponent();
    component.onDateRangeChange([new Date(2026, 0, 1), null]);
    expect(router.navigate).not.toHaveBeenCalled();
    component.onDateRangeChange([new Date(2026, 0, 1), new Date(2026, 5, 30)]);
    expect(router.navigate).toHaveBeenCalledWith([], expect.objectContaining({queryParams: {from: '2026-01-01', to: '2026-06-30'}}));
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

  it('should keep the page size when clearing the filters', () => {
    createComponent({page_size: '50', search: 'x', type: 'FEE'});
    expect(component.hasFilters()).toBe(true);
    component.clearFilters();
    expect(router.navigate).toHaveBeenCalledWith([], expect.objectContaining({queryParams: {page_size: '50'}}));
  });

  it('should export with the current filters', () => {
    createComponent({broker_id: 'b1', account_id: 'acc1', type: ['BUY'], page: '4'});
    const download = jest.spyOn(component as never, 'downloadBlob' as never).mockImplementation(() => undefined as never);
    transactionsService.exportTransactions.mockReturnValue(of(new HttpResponse({
      body: new Blob(['a,b']),
      headers: new HttpHeaders({'Content-Disposition': 'attachment; filename="transactions-20261204.csv"'}),
    })));

    component.export('csv');

    expect(transactionsService.exportTransactions).toHaveBeenCalledWith(
      'csv', ['acc1'], ['b1'], undefined, ['BUY'], undefined, undefined, undefined, undefined, 'fr', '-date',
      'response', false, {httpHeaderAccept: 'text/csv'});
    expect(download).toHaveBeenCalledWith(expect.any(Blob), 'transactions-20261204.csv');
    expect(component.exporting).toBe(false);
  });

  it('should warn when the export is truncated', () => {
    createComponent();
    jest.spyOn(component as never, 'downloadBlob' as never).mockImplementation(() => undefined as never);
    transactionsService.exportTransactions.mockReturnValue(of(new HttpResponse({
      body: new Blob(['a']),
      headers: new HttpHeaders({'X-Export-Truncated': 'true'}),
    })));
    component.export('xlsx');
    expect(notificationService.showToastWarn).toHaveBeenCalledWith('transactions.export.truncated');
  });

  it('should compute a default export filename', () => {
    expect(exportFilename(null, 'xlsx', new Date(2026, 11, 4))).toBe('transactions-20261204.xlsx');
    expect(exportFilename("attachment; filename*=UTF-8''export%20a.csv", 'csv')).toBe('export a.csv');
  });
});
