import {
  defaultSyncRunFilters,
  formatDuration,
  hasSyncRunFilters,
  queryParamsToSyncRunFilters,
  successRate,
  syncRunFiltersToQuery,
  syncRunFiltersToQueryParams
} from './sync-runs';

describe('sync runs utils', () => {
  it('should format durations', () => {
    expect(formatDuration(undefined)).toBe('—');
    expect(formatDuration(-1)).toBe('—');
    expect(formatDuration(850)).toBe('850 ms');
    expect(formatDuration(1234)).toBe('1.2 s');
    expect(formatDuration(42_000)).toBe('42 s');
    expect(formatDuration(185_000)).toBe('3 min 05 s');
    expect(formatDuration(3_720_000)).toBe('1 h 02 min');
  });

  it('should round-trip the filters through the URL', () => {
    const f = {
      ...defaultSyncRunFilters(), page: 2, accountIds: ['a1'], statuses: ['error' as const], triggers: ['schedule' as const],
      providers: ['binance'], errorCodes: ['network'], from: '2026-01-01', to: '2026-01-31', search: 'bob',
    };
    const params = syncRunFiltersToQueryParams(f);
    expect(params).toEqual({
      page: '2', account_id: ['a1'], status: ['error'], trigger: ['schedule'], provider: ['binance'], error_code: ['network'],
      from: '2026-01-01', to: '2026-01-31', search: 'bob',
    });
    expect(queryParamsToSyncRunFilters(params)).toEqual(f);
    expect(syncRunFiltersToQueryParams(defaultSyncRunFilters())).toEqual({});
  });

  it('should drop invalid values', () => {
    const f = queryParamsToSyncRunFilters({page: '0', page_size: '7', status: ['nope', 'success'], error_code: 'weird', from: 'x'});
    expect(f).toEqual({...defaultSyncRunFilters(), statuses: ['success']});
    expect(hasSyncRunFilters(f)).toBe(true);
    expect(hasSyncRunFilters(defaultSyncRunFilters())).toBe(false);
  });

  it('should build the API query', () => {
    const q = syncRunFiltersToQuery({...defaultSyncRunFilters(), statuses: ['error'], from: '2026-03-01'});
    expect(q).toEqual(expect.objectContaining({status: ['error'], accountId: undefined, from: '2026-03-01T00:00:00Z', to: undefined, page: 1, pageSize: 25}));
  });

  it('should compute the success rate', () => {
    expect(successRate(9, 1)).toBe(90);
    expect(successRate(2, 1)).toBe(66.7);
    expect(successRate(0, 0)).toBeUndefined();
  });
});
