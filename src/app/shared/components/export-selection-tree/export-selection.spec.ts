import {buildExportNodes, checkNodes, toExportSelection} from './export-selection';

const tree = () => buildExportNodes([
  {id: 'b1', name: 'B1', accounts: [
    {id: 'a1', name: 'A1', assets: [{id: 's1', name: 'S1'}, {id: 's2', name: 'S2'}]},
    {id: 'a2', name: 'A2', assets: [{id: 's1', name: 'S1'}]},
  ]},
  {id: 'b2', name: 'B2', accounts: [{id: 'a3', name: 'A3', assets: [{id: 's3', name: 'S3'}]}]},
]);

describe('export selection', () => {
  it('everything checked → all', () => {
    const nodes = tree();
    const sel = toExportSelection(nodes, checkNodes(nodes, () => true));
    expect(sel.all).toBe(true);
    expect(sel.assetIds.sort()).toEqual(['s1', 's2', 's3']);
  });

  it('one asset leaf → its account and broker are partial, so selected', () => {
    const nodes = tree();
    const sel = toExportSelection(nodes, checkNodes(nodes, n => n.key === 's:a1:s2'));
    expect(sel).toEqual({brokerIds: ['b1'], accountIds: ['a1'], assetIds: ['s2'], all: false});
  });

  it('a checked account checks its assets; assets are deduplicated across accounts', () => {
    const nodes = tree();
    const sel = toExportSelection(nodes, checkNodes(nodes, n => n.key === 'b:b1'));
    expect(sel).toEqual({brokerIds: ['b1'], accountIds: ['a1', 'a2'], assetIds: ['s1', 's2'], all: false});
  });

  it('nothing checked → empty', () => {
    const nodes = tree();
    expect(toExportSelection(nodes, checkNodes(nodes, () => false)))
      .toEqual({brokerIds: [], accountIds: [], assetIds: [], all: false});
  });
});
