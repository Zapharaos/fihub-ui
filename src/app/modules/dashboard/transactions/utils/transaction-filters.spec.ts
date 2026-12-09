import {
  activeFilterCount,
  clearedFilters,
  datePresetRange,
  defaultFilters,
  filterChips,
  filtersToQuery,
  filtersToQueryParams,
  parseAmount,
  queryParamsToFilters,
  removeChip,
  sameFilters,
  sortToTableSort,
  tableSortToSort,
  TransactionFilters
} from './transaction-filters';

describe('transaction filters', () => {

  it('should omit default values from the query params', () => {
    expect(filtersToQueryParams(defaultFilters())).toEqual({});
  });

  it('should write and read back the full state', () => {
    const filters: TransactionFilters = {
      page: 3, pageSize: 50, brokerIds: ['b1'], accountIds: ['acc1', 'acc2'], assetIds: ['a1'], types: ['BUY', 'SELL'],
      sources: ['csv'], currencies: ['EUR', 'USD'], minAmount: '10', maxAmount: '99.5', syncRunId: 'r1', importId: 'i1',
      from: '2026-01-01', to: '2026-12-31', search: 'apple', sort: 'price',
    };
    const params = filtersToQueryParams(filters);
    expect(params).toEqual({
      page: '3', page_size: '50', broker_id: ['b1'], account_id: ['acc1', 'acc2'], asset_id: ['a1'], type: ['BUY', 'SELL'],
      source: ['csv'], currency: ['EUR', 'USD'], min_amount: '10', max_amount: '99.5', sync_run_id: 'r1', import_id: 'i1',
      from: '2026-01-01', to: '2026-12-31', search: 'apple', sort: 'price',
    });
    expect(queryParamsToFilters(params)).toEqual(filters);
  });

  it('should ignore invalid query params', () => {
    const filters = queryParamsToFilters({
      page: '-2', page_size: '33', type: ['BUY', 'NOPE'], source: 'robot', from: '2026-13-01', sort: 'broker', search: '  ',
      min_amount: 'abc', max_amount: '-3', currency: ['eur', '€'],
    });
    expect(filters).toEqual({...defaultFilters(), types: ['BUY'], currencies: ['EUR']});
  });

  it('should accept single values for multi filters and drop duplicates', () => {
    expect(queryParamsToFilters({type: 'DIVIDEND'}).types).toEqual(['DIVIDEND']);
    expect(queryParamsToFilters({account_id: ['a', 'a', 'b']}).accountIds).toEqual(['a', 'b']);
  });

  it('should parse amounts', () => {
    expect(parseAmount('12,5')).toBe('12.5');
    expect(parseAmount('12')).toBe('12');
    expect(parseAmount('1e3')).toBeUndefined();
  });

  it('should convert to API arguments with inclusive UTC bounds', () => {
    const query = filtersToQuery({...defaultFilters(), from: '2026-01-01', to: '2026-01-31', types: ['FEE'], accountIds: ['a1'], minAmount: '5'});
    expect(query).toEqual(expect.objectContaining({
      page: 1, pageSize: 25, accountId: ['a1'], brokerId: undefined, assetId: undefined, type: ['FEE'], minAmount: '5',
      from: '2026-01-01T00:00:00Z', to: '2026-01-31T23:59:59Z', search: undefined, sort: '-date',
    }));
    expect(filtersToQuery(defaultFilters(), false).page).toBeUndefined();
    expect(filtersToQuery(defaultFilters()).type).toBeUndefined();
  });

  it('should count, list and remove active filters', () => {
    const filters: TransactionFilters = {
      ...defaultFilters(), page: 4, types: ['BUY', 'SELL'], minAmount: '1', from: '2026-01-01', search: 'x', currencies: ['EUR'],
    };
    expect(activeFilterCount(filters)).toBe(6);
    const chips = filterChips(filters);
    expect(chips).toEqual([
      {key: 'types', value: 'BUY'}, {key: 'types', value: 'SELL'}, {key: 'currencies', value: 'EUR'},
      {key: 'minAmount'}, {key: 'from'}, {key: 'search'},
    ]);
    expect(removeChip(filters, chips[0]).types).toEqual(['SELL']);
    expect(removeChip(filters, chips[0]).page).toBe(1);
    expect(removeChip(filters, {key: 'from'}).from).toBeUndefined();
    expect(removeChip(filters, {key: 'search'}).search).toBeUndefined();
    expect(clearedFilters({...filters, pageSize: 50})).toEqual({...defaultFilters(), pageSize: 50});
  });

  it('should compute date presets', () => {
    const now = new Date(2026, 2, 15);
    expect(datePresetRange('7d', now)).toEqual({from: '2026-03-09', to: '2026-03-15'});
    expect(datePresetRange('month', now)).toEqual({from: '2026-03-01', to: '2026-03-15'});
    expect(datePresetRange('last-month', now)).toEqual({from: '2026-02-01', to: '2026-02-28'});
    expect(datePresetRange('ytd', now)).toEqual({from: '2026-01-01', to: '2026-03-15'});
    expect(datePresetRange('last-year', now)).toEqual({from: '2025-01-01', to: '2025-12-31'});
    expect(datePresetRange('12m', now)).toEqual({from: '2025-03-16', to: '2026-03-15'});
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
