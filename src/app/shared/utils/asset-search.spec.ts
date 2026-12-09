import {buildAssetOptionGroups, candidateToAssetInput} from './asset-search';

describe('asset search utils', () => {
  it('should group local assets before provider candidates', () => {
    const groups = buildAssetOptionGroups({
      assets: [{id: 'a1', symbol: 'CW8', name: 'Amundi MSCI World', quote_currency: 'EUR', price_source: 'yahoo'}],
      candidates: [{symbol: 'AAPL', name: 'Apple Inc.', exchange: 'NMS', quote_currency: 'USD', source: 'yahoo', source_id: 'AAPL', type: 'stock'}],
    });

    expect(groups.map(g => g.label)).toEqual(['assets.select.group-local', 'assets.select.group-providers']);
    expect(groups[0].items[0]).toMatchObject({id: 'a1', symbol: 'CW8', currency: 'EUR', source: 'yahoo'});
    expect(groups[1].items[0]).toMatchObject({id: 'yahoo:AAPL', symbol: 'AAPL', exchange: 'NMS', currency: 'USD'});
    expect(groups[1].items[0].candidate).toBeDefined();
  });

  it('should drop empty groups', () => {
    expect(buildAssetOptionGroups({assets: [], candidates: []})).toEqual([]);
    expect(buildAssetOptionGroups(undefined)).toEqual([]);
  });

  it('should build the asset input with its price mapping', () => {
    expect(candidateToAssetInput({
      symbol: 'btc', name: 'Bitcoin', type: 'crypto', source: 'coingecko', source_id: 'bitcoin', quote_currency: 'EUR', exchange: '',
    })).toEqual({
      symbol: 'BTC', name: 'Bitcoin', type: 'crypto', isin: undefined, exchange: undefined,
      quote_currency: 'EUR', price_source: 'coingecko', price_source_id: 'bitcoin',
    });
  });
});
