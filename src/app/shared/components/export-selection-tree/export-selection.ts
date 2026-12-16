import {TreeNode} from 'primeng/api';
import {HandlersExportTreeBroker} from '@core/api';

export type ExportNodeLevel = 'broker' | 'account' | 'asset';

export interface ExportSelection {
  brokerIds: string[];
  accountIds: string[];
  assetIds: string[];
  /** Everything is checked: send no filters. */
  all: boolean;
}

export interface ExportNodeData {
  level: ExportNodeLevel;
  id: string;
  logo?: string;
  archived?: boolean;
  type?: string;
  symbol?: string;
}

/** Tree nodes broker → account → asset (keys are unique: an asset can sit under several accounts). */
export function buildExportNodes(brokers: HandlersExportTreeBroker[]): TreeNode<ExportNodeData>[] {
  return brokers.map(b => ({
    key: `b:${b.id}`,
    label: b.name,
    expanded: true,
    data: {level: 'broker', id: b.id!},
    children: (b.accounts ?? []).map(a => ({
      key: `a:${a.id}`,
      label: a.name,
      data: {level: 'account', id: a.id!, archived: a.archived, type: a.type},
      children: (a.assets ?? []).map(s => ({
        key: `s:${a.id}:${s.id}`,
        label: s.symbol ? `${s.symbol} · ${s.name}` : s.name,
        leaf: true,
        data: {level: 'asset', id: s.id!, logo: s.logo_url, symbol: s.symbol},
      })),
    })),
  }) as TreeNode<ExportNodeData>);
}

/**
 * Checks the nodes `isChecked` matches (and their descendants), then sets the parents' checked / partial state
 * like PrimeNG's propagation. Returns the checked nodes (the p-tree selection).
 */
export function checkNodes(nodes: TreeNode<ExportNodeData>[], isChecked: (n: TreeNode<ExportNodeData>) => boolean): TreeNode<ExportNodeData>[] {
  const selection: TreeNode<ExportNodeData>[] = [];
  const visit = (node: TreeNode<ExportNodeData>, inherited: boolean): 'all' | 'some' | 'none' => {
    const self = inherited || isChecked(node);
    const children = node.children ?? [];
    let state: 'all' | 'some' | 'none' = self ? 'all' : 'none';
    if (children.length) {
      const states = children.map(c => visit(c, self));
      state = states.every(s => s === 'all') ? 'all' : states.some(s => s !== 'none') ? 'some' : 'none';
    }
    node.partialSelected = state === 'some';
    if (state === 'all') {
      selection.push(node);
    }
    return state;
  };
  nodes.forEach(n => visit(n, false));
  return selection;
}

/** Selection → export filters: checked or partial brokers / accounts, checked asset leaves (deduplicated). */
export function toExportSelection(nodes: TreeNode<ExportNodeData>[], selection: TreeNode<ExportNodeData>[]): ExportSelection {
  const checked = new Set(selection.map(n => n.key));
  const ids = {broker: new Set<string>(), account: new Set<string>(), asset: new Set<string>()};
  let all = true;
  const visit = (node: TreeNode<ExportNodeData>) => {
    const isChecked = checked.has(node.key);
    all &&= isChecked;
    if (isChecked || (node.partialSelected && node.data!.level !== 'asset')) {
      ids[node.data!.level].add(node.data!.id);
    }
    node.children?.forEach(visit);
  };
  nodes.forEach(visit);
  return {brokerIds: [...ids.broker], accountIds: [...ids.account], assetIds: [...ids.asset], all};
}

/** Exportable levels, in order, with their icon. */
export const PROFILE_LEVELS = [
  {key: 'brokers', icon: 'pi-building'},
  {key: 'accounts', icon: 'pi-wallet'},
  {key: 'assets', icon: 'pi-chart-line'},
  {key: 'transactions', icon: 'pi-arrow-right-arrow-left'},
];
