import {
  defaultFilters,
  filtersToQuery,
  filtersToQueryParams,
  queryParamsToFilters,
  sameFilters,
  sortToTableSort,
  tableSortToSort
} from './transaction-filters';

describe('transaction filters', () => {

  it('should omit default values from the query params', () => {
    expect(filtersToQueryParams(defaultFilters())).toEqual({});
  });

  it('should write and read back the full state', () => {
    const filters = {
      page: 3, pageSize: 50, brokerId: 'b1', accountId: 'acc1', assetId: 'a1', types: ['BUY', 'SELL'] as const,
      from: '2026-01-01', to: '2026-12-31', search: 'apple', sort: 'price' as const,
    };
    const params = filtersToQueryParams({...filters, types: [...filters.types]});
    expect(params).toEqual({
      page: '3', page_size: '50', broker_id: 'b1', account_id: 'acc1', asset_id: 'a1', type: ['BUY', 'SELL'],
      from: '2026-01-01', to: '2026-12-31', search: 'apple', sort: 'price',
    });
    expect(queryParamsToFilters(params)).toEqual({...filters, types: ['BUY', 'SELL']});
  });

  it('should ignore invalid query params', () => {
    const filters = queryParamsToFilters({
      page: '-2', page_size: '33', type: ['BUY', 'NOPE'], from: '2026-13-01', sort: 'broker', search: '  ',
    });
    expect(filters).toEqual({...defaultFilters(), types: ['BUY']});
  });

  it('should accept a single type', () => {
    expect(queryParamsToFilters({type: 'DIVIDEND'}).types).toEqual(['DIVIDEND']);
  });

  it('should convert to API arguments with inclusive UTC bounds', () => {
    const query = filtersToQuery({...defaultFilters(), from: '2026-01-01', to: '2026-01-31', types: ['FEE']});
    expect(query).toEqual({
      page: 1, pageSize: 25, brokerId: undefined, accountId: undefined, assetId: undefined, type: ['FEE'],
      from: '2026-01-01T00:00:00Z', to: '2026-01-31T23:59:59Z', search: undefined, sort: '-date',
    });
    expect(filtersToQuery(defaultFilters(), false).page).toBeUndefined();
    expect(filtersToQuery(defaultFilters()).type).toBeUndefined();
  });

  it('should convert table sorts', () => {
    expect(tableSortToSort('price', -1)).toBe('-price');
    expect(tableSortToSort('asset', 1)).toBe('asset');
    expect(tableSortToSort('broker.name', 1)).toBe('-date');
    expect(tableSortToSort(undefined, undefined)).toBe('-date');
    expect(sortToTableSort('-quantity')).toEqual({field: 'quantity', order: -1});
    expect(sortToTableSort('date')).toEqual({field: 'date', order: 1});
  });

  it('should compare states', () => {
    expect(sameFilters(defaultFilters(), {...defaultFilters()})).toBe(true);
    expect(sameFilters(defaultFilters(), {...defaultFilters(), page: 2})).toBe(false);
  });
});
