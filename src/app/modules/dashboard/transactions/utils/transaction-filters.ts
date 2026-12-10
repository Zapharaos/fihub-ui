import {Params} from "@angular/router";
import {ModelsTransactionSource, ModelsTransactionType} from "@core/api";
import {TransactionQuery, TransactionSort} from "@shared/services/broker-image.service";
import {TRANSACTION_TYPES} from "@shared/utils/transaction-types";
import {fromIsoDay, toIsoDay, toUtcEndOfDayIso, toUtcMidnightIso} from "@shared/utils/date";

export const DEFAULT_PAGE_SIZE = 25;
/** Storage key of the page size last chosen (kept across reloads). */
export const PAGE_SIZE_KEY = 'transactions.pageSize';

/** Page size used when the URL has none: the last one chosen, else the default. */
export function preferredPageSize(): number {
  try {
    const stored = Number(localStorage.getItem(PAGE_SIZE_KEY));
    return PAGE_SIZES.includes(stored) ? stored : DEFAULT_PAGE_SIZE;
  } catch {
    return DEFAULT_PAGE_SIZE;
  }
}

/** Remembers the page size chosen. */
export function savePageSize(size: number): void {
  try {
    localStorage.setItem(PAGE_SIZE_KEY, String(size));
  } catch {
    // storage unavailable: the choice only lasts for the session
  }
}
export const PAGE_SIZES = [10, 25, 50, 100, 200];
export const DEFAULT_SORT: TransactionSort = '-date';
export const SORT_FIELDS = ['date', 'price', 'quantity', 'asset'] as const;
export const TRANSACTION_SOURCES: ModelsTransactionSource[] = Object.values(ModelsTransactionSource);

/**
 * State of the transactions list (pagination, filters, sort), kept in the URL query params.
 * Dates are calendar days ("YYYY-MM-DD"), amounts are decimal strings.
 */
export interface TransactionFilters {
  page: number;
  pageSize: number;
  accountIds: string[];
  brokerIds: string[];
  assetIds: string[];
  types: ModelsTransactionType[];
  sources: ModelsTransactionSource[];
  currencies: string[];
  minAmount?: string;
  maxAmount?: string;
  minQuantity?: string;
  maxQuantity?: string;
  syncRunId?: string;
  importId?: string;
  from?: string;
  to?: string;
  search?: string;
  sort: TransactionSort;
}

/** Filters only (no pagination / sort): what the drawer, the chips and the export work on. */
export type TransactionFilterKey = Exclude<keyof TransactionFilters, 'page' | 'pageSize' | 'sort'>;

export function defaultFilters(): TransactionFilters {
  return {
    page: 1, pageSize: DEFAULT_PAGE_SIZE, accountIds: [], brokerIds: [], assetIds: [], types: [], sources: [], currencies: [],
    sort: DEFAULT_SORT,
  };
}

function single(value: unknown): string | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined;
}

/** Values of a repeated query param ("?type=BUY&type=SELL"), de-duplicated, empty ones dropped. */
function multi(value: unknown): string[] {
  const values = (Array.isArray(value) ? value : value !== undefined && value !== null ? [value] : []) as unknown[];
  return [...new Set(values.filter((v): v is string => typeof v === 'string').map(v => v.trim()).filter(v => v !== ''))];
}

function positiveInt(value: unknown): number | undefined {
  const v = single(value);
  if (!v || !/^\d+$/.test(v)) {
    return undefined;
  }
  const n = Number(v);
  return n > 0 ? n : undefined;
}

/** A non-negative decimal amount ("12", "12.5"; a comma is read as the decimal separator). */
export function parseAmount(value: unknown): string | undefined {
  const v = single(value)?.replace(',', '.');
  return v && /^\d+(\.\d+)?$/.test(v) ? v : undefined;
}

function isSort(value: string | undefined): value is TransactionSort {
  return !!value && (SORT_FIELDS as readonly string[]).includes(value.replace(/^-/, ''));
}

function day(value: unknown): string | undefined {
  const v = single(value);
  return v && fromIsoDay(v) ? v : undefined;
}

/** Reads the list state from the URL query params (invalid values fall back to defaults). */
export function queryParamsToFilters(params: Params): TransactionFilters {
  const filters = defaultFilters();
  filters.page = positiveInt(params['page']) ?? 1;
  const pageSize = positiveInt(params['page_size']);
  filters.pageSize = pageSize && PAGE_SIZES.includes(pageSize) ? pageSize : preferredPageSize();
  filters.accountIds = multi(params['account_id']);
  filters.brokerIds = multi(params['broker_id']);
  filters.assetIds = multi(params['asset_id']);
  filters.types = multi(params['type']).filter((t): t is ModelsTransactionType => (TRANSACTION_TYPES as string[]).includes(t));
  filters.sources = multi(params['source']).filter((s): s is ModelsTransactionSource => (TRANSACTION_SOURCES as string[]).includes(s));
  filters.currencies = multi(params['currency']).map(c => c.toUpperCase()).filter(c => /^[A-Z0-9]{2,10}$/.test(c));
  filters.minAmount = parseAmount(params['min_amount']);
  filters.maxAmount = parseAmount(params['max_amount']);
  filters.minQuantity = parseAmount(params['min_quantity']);
  filters.maxQuantity = parseAmount(params['max_quantity']);
  filters.syncRunId = single(params['sync_run_id']);
  filters.importId = single(params['import_id']);
  filters.from = day(params['from']);
  filters.to = day(params['to']);
  filters.search = single(params['search']);
  const sort = single(params['sort']);
  filters.sort = isSort(sort) ? sort : DEFAULT_SORT;
  return filters;
}

/** Writes the list state to URL query params (default values are omitted to keep the URL short). */
export function filtersToQueryParams(filters: TransactionFilters): Params {
  const params: Params = {};
  if (filters.page > 1) params['page'] = String(filters.page);
  if (filters.pageSize !== preferredPageSize()) params['page_size'] = String(filters.pageSize);
  if (filters.accountIds.length) params['account_id'] = [...filters.accountIds];
  if (filters.brokerIds.length) params['broker_id'] = [...filters.brokerIds];
  if (filters.assetIds.length) params['asset_id'] = [...filters.assetIds];
  if (filters.types.length) params['type'] = [...filters.types];
  if (filters.sources.length) params['source'] = [...filters.sources];
  if (filters.currencies.length) params['currency'] = [...filters.currencies];
  if (filters.minAmount) params['min_amount'] = filters.minAmount;
  if (filters.maxAmount) params['max_amount'] = filters.maxAmount;
  if (filters.minQuantity) params['min_quantity'] = filters.minQuantity;
  if (filters.maxQuantity) params['max_quantity'] = filters.maxQuantity;
  if (filters.syncRunId) params['sync_run_id'] = filters.syncRunId;
  if (filters.importId) params['import_id'] = filters.importId;
  if (filters.from) params['from'] = filters.from;
  if (filters.to) params['to'] = filters.to;
  if (filters.search) params['search'] = filters.search;
  if (filters.sort !== DEFAULT_SORT) params['sort'] = filters.sort;
  return params;
}

const orUndefined = <T>(values: T[]): T[] | undefined => values.length ? [...values] : undefined;

/** Converts the list state to the API arguments (days -> RFC 3339 UTC, "to" inclusive until the end of the day). */
export function filtersToQuery(filters: TransactionFilters, withPagination = true): TransactionQuery {
  const from = fromIsoDay(filters.from);
  const to = fromIsoDay(filters.to);
  return {
    page: withPagination ? filters.page : undefined,
    pageSize: withPagination ? filters.pageSize : undefined,
    accountId: orUndefined(filters.accountIds),
    brokerId: orUndefined(filters.brokerIds),
    assetId: orUndefined(filters.assetIds),
    type: orUndefined(filters.types),
    source: orUndefined(filters.sources),
    currency: orUndefined(filters.currencies),
    minAmount: filters.minAmount,
    maxAmount: filters.maxAmount,
    minQuantity: filters.minQuantity,
    maxQuantity: filters.maxQuantity,
    syncRunId: filters.syncRunId,
    importId: filters.importId,
    from: from ? toUtcMidnightIso(from) : undefined,
    to: to ? toUtcEndOfDayIso(to) : undefined,
    search: filters.search,
    sort: filters.sort,
  };
}

/** Number of active filters (the search included), for the filter button badge. */
export function activeFilterCount(filters: TransactionFilters): number {
  return filters.accountIds.length + filters.brokerIds.length + filters.assetIds.length + filters.types.length
    + filters.sources.length + filters.currencies.length
    + (filters.minAmount || filters.maxAmount ? 1 : 0)
    + (filters.minQuantity || filters.maxQuantity ? 1 : 0)
    + (filters.from || filters.to ? 1 : 0)
    + (filters.syncRunId ? 1 : 0) + (filters.importId ? 1 : 0)
    + (filters.search ? 1 : 0);
}

/** Filters reset (pagination size and sort kept). */
export function clearedFilters(filters: TransactionFilters): TransactionFilters {
  return {...defaultFilters(), pageSize: filters.pageSize, sort: filters.sort};
}

/** One removable chip per active filter value. */
export interface FilterChip {
  key: TransactionFilterKey;
  /** Removed value for list filters. */
  value?: string;
}

export function filterChips(filters: TransactionFilters): FilterChip[] {
  const chips: FilterChip[] = [];
  const lists: TransactionFilterKey[] = ['accountIds', 'brokerIds', 'assetIds', 'types', 'sources', 'currencies'];
  for (const key of lists) {
    (filters[key] as string[]).forEach(value => chips.push({key, value}));
  }
  if (filters.minAmount || filters.maxAmount) chips.push({key: 'minAmount'});
  if (filters.minQuantity || filters.maxQuantity) chips.push({key: 'minQuantity'});
  if (filters.from || filters.to) chips.push({key: 'from'});
  if (filters.syncRunId) chips.push({key: 'syncRunId'});
  if (filters.importId) chips.push({key: 'importId'});
  if (filters.search) chips.push({key: 'search'});
  return chips;
}

/** The filters without a chip (amount and period chips clear both bounds). */
export function removeChip(filters: TransactionFilters, chip: FilterChip): TransactionFilters {
  const next: TransactionFilters = {...filters, page: 1};
  switch (chip.key) {
    case 'minAmount':
    case 'maxAmount':
      next.minAmount = undefined;
      next.maxAmount = undefined;
      break;
    case 'minQuantity':
    case 'maxQuantity':
      next.minQuantity = undefined;
      next.maxQuantity = undefined;
      break;
    case 'from':
    case 'to':
      next.from = undefined;
      next.to = undefined;
      break;
    case 'accountIds':
    case 'brokerIds':
    case 'assetIds':
    case 'types':
    case 'sources':
    case 'currencies':
      (next[chip.key] as string[]) = (filters[chip.key] as string[]).filter(v => v !== chip.value);
      break;
    default:
      next[chip.key] = undefined;
  }
  return next;
}

/** Date range presets of the filters. */
export type DatePreset = '7d' | '30d' | 'month' | 'last-month' | 'ytd' | 'last-year' | '12m';
export const DATE_PRESETS: DatePreset[] = ['7d', '30d', 'month', 'last-month', 'ytd', 'last-year', '12m'];

/** Calendar days of a preset, relative to `now` (local time). */
export function datePresetRange(preset: DatePreset, now = new Date()): {from: string; to: string} {
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  const today = toIsoDay(new Date(y, m, d));
  switch (preset) {
    case '7d':
      return {from: toIsoDay(new Date(y, m, d - 6)), to: today};
    case '30d':
      return {from: toIsoDay(new Date(y, m, d - 29)), to: today};
    case 'month':
      return {from: toIsoDay(new Date(y, m, 1)), to: today};
    case 'last-month':
      return {from: toIsoDay(new Date(y, m - 1, 1)), to: toIsoDay(new Date(y, m, 0))};
    case 'ytd':
      return {from: toIsoDay(new Date(y, 0, 1)), to: today};
    case 'last-year':
      return {from: toIsoDay(new Date(y - 1, 0, 1)), to: toIsoDay(new Date(y - 1, 11, 31))};
    case '12m':
      return {from: toIsoDay(new Date(y - 1, m, d + 1)), to: today};
  }
}

/** Converts a p-table sort (field + order) to the API sort. */
export function tableSortToSort(field: string | null | undefined, order: number | null | undefined): TransactionSort {
  const candidate = field && order ? `${order < 0 ? '-' : ''}${field}` : undefined;
  return isSort(candidate) ? candidate : DEFAULT_SORT;
}

/** Converts the API sort to a p-table sort. */
export function sortToTableSort(sort: TransactionSort): {field: string, order: number} {
  return sort.startsWith('-') ? {field: sort.substring(1), order: -1} : {field: sort, order: 1};
}

/** Whether two states are equal (used to avoid useless navigations). */
export function sameFilters(a: TransactionFilters, b: TransactionFilters): boolean {
  return JSON.stringify(filtersToQueryParams(a)) === JSON.stringify(filtersToQueryParams(b));
}
