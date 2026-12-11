import {Params} from '@angular/router';
import {ModelsSyncRunStatus, ModelsSyncTrigger} from '@core/api';
import {fromIsoDay, toUtcEndOfDayIso, toUtcMidnightIso} from '@shared/utils/date';
import {SYNC_ERROR_CODES} from '@modules/dashboard/accounts/sync.utils';

export const SYNC_STATUSES: ModelsSyncRunStatus[] = ['success', 'error', 'running', 'queued'];
export const SYNC_TRIGGERS: ModelsSyncTrigger[] = ['manual', 'schedule', 'initial'];
/** Providers of the runs: the API-key / address connectors, and the bank connections (Enable Banking). */
export const SYNC_PROVIDERS = ['binance', 'bitcoin', 'ethereum', 'enablebanking'];
export const SYNC_RUNS_PAGE_SIZE = 25;
export const SYNC_RUNS_PAGE_SIZES = [10, 25, 50, 100, 200];

/** Human duration of a run ("850 ms", "12.4 s", "3 min 05 s", "1 h 02 min"); "—" when unknown. */
export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !isFinite(ms) || ms < 0) {
    return '—';
  }
  if (ms < 1000) {
    return `${Math.round(ms)} ms`;
  }
  const seconds = ms / 1000;
  if (seconds < 60) {
    return `${seconds < 10 ? seconds.toFixed(1) : Math.round(seconds)} s`;
  }
  const totalSeconds = Math.round(seconds);
  const minutes = Math.floor(totalSeconds / 60);
  if (minutes < 60) {
    return `${minutes} min ${String(totalSeconds % 60).padStart(2, '0')} s`;
  }
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

/** Filters of the sync runs lists (user, account and admin), kept in the URL. Days are "YYYY-MM-DD". */
export interface SyncRunFilters {
  page: number;
  pageSize: number;
  accountIds: string[];
  userIds: string[];
  statuses: ModelsSyncRunStatus[];
  triggers: ModelsSyncTrigger[];
  providers: string[];
  errorCodes: string[];
  search?: string;
  from?: string;
  to?: string;
}

export function defaultSyncRunFilters(): SyncRunFilters {
  return {page: 1, pageSize: SYNC_RUNS_PAGE_SIZE, accountIds: [], userIds: [], statuses: [], triggers: [], providers: [], errorCodes: []};
}

function list(value: unknown): string[] {
  const values = (Array.isArray(value) ? value : value ? [value] : []) as unknown[];
  return [...new Set(values.filter((v): v is string => typeof v === 'string' && v.trim() !== '').map(v => v.trim()))];
}

function single(value: unknown): string | undefined {
  return list(value)[0];
}

export function queryParamsToSyncRunFilters(params: Params): SyncRunFilters {
  const f = defaultSyncRunFilters();
  const page = Number(single(params['page']));
  f.page = Number.isInteger(page) && page > 0 ? page : 1;
  const size = Number(single(params['page_size']));
  f.pageSize = SYNC_RUNS_PAGE_SIZES.includes(size) ? size : SYNC_RUNS_PAGE_SIZE;
  f.accountIds = list(params['account_id']);
  f.userIds = list(params['user_id']);
  f.statuses = list(params['status']).filter((s): s is ModelsSyncRunStatus => (SYNC_STATUSES as string[]).includes(s));
  f.triggers = list(params['trigger']).filter((t): t is ModelsSyncTrigger => (SYNC_TRIGGERS as string[]).includes(t));
  f.providers = list(params['provider']);
  f.errorCodes = list(params['error_code']).filter(c => (SYNC_ERROR_CODES as readonly string[]).includes(c));
  f.search = single(params['search']);
  const from = single(params['from']);
  f.from = from && fromIsoDay(from) ? from : undefined;
  const to = single(params['to']);
  f.to = to && fromIsoDay(to) ? to : undefined;
  return f;
}

export function syncRunFiltersToQueryParams(f: SyncRunFilters): Params {
  const p: Params = {};
  if (f.page > 1) p['page'] = String(f.page);
  if (f.pageSize !== SYNC_RUNS_PAGE_SIZE) p['page_size'] = String(f.pageSize);
  if (f.accountIds.length) p['account_id'] = [...f.accountIds];
  if (f.userIds.length) p['user_id'] = [...f.userIds];
  if (f.statuses.length) p['status'] = [...f.statuses];
  if (f.triggers.length) p['trigger'] = [...f.triggers];
  if (f.providers.length) p['provider'] = [...f.providers];
  if (f.errorCodes.length) p['error_code'] = [...f.errorCodes];
  if (f.search) p['search'] = f.search;
  if (f.from) p['from'] = f.from;
  if (f.to) p['to'] = f.to;
  return p;
}

/** API arguments (empty lists omitted, inclusive UTC day bounds). */
export interface SyncRunQuery {
  accountId?: string[];
  userId?: string[];
  status?: string[];
  trigger?: string[];
  provider?: string[];
  errorCode?: string[];
  search?: string;
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}

export function syncRunFiltersToQuery(f: SyncRunFilters): SyncRunQuery {
  const nonEmpty = (v: string[]) => v.length ? [...v] : undefined;
  const from = fromIsoDay(f.from);
  const to = fromIsoDay(f.to);
  return {
    accountId: nonEmpty(f.accountIds),
    userId: nonEmpty(f.userIds),
    status: nonEmpty(f.statuses),
    trigger: nonEmpty(f.triggers),
    provider: nonEmpty(f.providers),
    errorCode: nonEmpty(f.errorCodes),
    search: f.search,
    from: from ? toUtcMidnightIso(from) : undefined,
    to: to ? toUtcEndOfDayIso(to) : undefined,
    page: f.page,
    pageSize: f.pageSize,
  };
}

export function hasSyncRunFilters(f: SyncRunFilters): boolean {
  return !!(f.accountIds.length || f.userIds.length || f.statuses.length || f.triggers.length || f.providers.length
    || f.errorCodes.length || f.search || f.from || f.to);
}

/** Success rate in percent (one decimal), undefined without finished runs. */
export function successRate(success: number | undefined, error: number | undefined): number | undefined {
  const done = (success ?? 0) + (error ?? 0);
  return done > 0 ? Math.round(((success ?? 0) / done) * 1000) / 10 : undefined;
}
