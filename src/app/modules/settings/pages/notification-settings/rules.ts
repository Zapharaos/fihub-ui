import {ModelsNotificationRule as NotificationRule} from '@core/api';

export type ScopeKind = 'global' | 'category' | 'event';
export type Frequency = 'instant' | 'daily' | 'weekly';

/** One matrix cell: 'inherit' = no rule, 'off' = rule disabled, otherwise an enabled rule with that frequency. */
export type CellValue = 'inherit' | 'off' | Frequency;
export type Cells = Record<string, CellValue>;

export const cellKey = (kind: ScopeKind, key: string, channelId: string) => `${kind}|${key}|${channelId}`;

export function rulesToCells(rules: NotificationRule[]): Cells {
  const cells: Cells = {};
  for (const r of rules) {
    cells[cellKey(r.scope_kind as ScopeKind, r.scope_key ?? '', r.channel_id ?? '')] = r.enabled ? (r.frequency as Frequency) : 'off';
  }
  return cells;
}

export function cellsToRules(cells: Cells): NotificationRule[] {
  return Object.entries(cells)
    .filter(([, v]) => v !== 'inherit')
    .map(([k, v]) => {
      const [scope_kind, scope_key, channel_id] = k.split('|') as [ScopeKind, string, string];
      return {scope_kind, scope_key, channel_id, enabled: v !== 'off', frequency: v === 'off' ? 'instant' : v as Frequency};
    });
}

/** Value applied for a cell after inheritance: event -> category -> global; missing global = off. */
export function effectiveCell(cells: Cells, channelId: string, category?: string, event?: string): Exclude<CellValue, 'inherit'> {
  const chain: [ScopeKind, string | undefined][] = [['event', event], ['category', category], ['global', '']];
  for (const [kind, key] of chain) {
    const v = key === undefined ? undefined : cells[cellKey(kind, key, channelId)];
    if (v && v !== 'inherit') {
      return v;
    }
  }
  return 'off';
}
