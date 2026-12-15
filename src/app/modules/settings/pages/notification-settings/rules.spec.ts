import {cellKey, cellsToRules, effectiveCell, rulesToCells} from './rules';
import {ModelsNotificationRule as NotificationRule} from '@core/api';

describe('notification rules matrix', () => {
  const rules: NotificationRule[] = [
    {scope_kind: 'global', scope_key: '', channel_id: 'c1', enabled: true, frequency: 'daily'},
    {scope_kind: 'category', scope_key: 'sync', channel_id: 'c1', enabled: false, frequency: 'instant'},
    {scope_kind: 'event', scope_key: 'sync-failed', channel_id: 'c1', enabled: true, frequency: 'instant'},
  ];

  it('round-trips rules through cells', () => {
    expect(cellsToRules(rulesToCells(rules))).toEqual(rules);
  });

  it('drops inherit cells when serializing', () => {
    const cells = rulesToCells(rules);
    cells[cellKey('event', 'sync-failed', 'c1')] = 'inherit';
    expect(cellsToRules(cells).map(r => r.scope_kind)).toEqual(['global', 'category']);
  });

  it('resolves inheritance event -> category -> global -> off', () => {
    const cells = rulesToCells(rules);
    expect(effectiveCell(cells, 'c1', 'sync', 'sync-failed')).toBe('instant');
    expect(effectiveCell(cells, 'c1', 'sync', 'sync-completed')).toBe('off');
    expect(effectiveCell(cells, 'c1', 'security', 'password-changed')).toBe('daily');
    expect(effectiveCell(cells, 'c2', 'sync')).toBe('off');
  });
});
