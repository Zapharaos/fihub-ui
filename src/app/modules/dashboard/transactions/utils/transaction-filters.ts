import {Params} from "@angular/router";
import {ModelsTransactionType} from "@core/api";
import {TransactionQuery, TransactionSort} from "@shared/services/broker-image.service";
import {TRANSACTION_TYPES} from "@shared/utils/transaction-types";
import {fromIsoDay, toUtcEndOfDayIso, toUtcMidnightIso} from "@shared/utils/date";

export const DEFAULT_PAGE_SIZE = 25;
export const PAGE_SIZES = [10, 25, 50, 100, 200];
export const DEFAULT_SORT: TransactionSort = '-date';
export const SORT_FIELDS = ['date', 'price', 'quantity', 'asset'] as const;

/**
 * State of the transactions list (pagination, filters, sort), kept in the URL query params.
 * Dates are calendar days ("YYYY-MM-DD").
 */
export interface TransactionFilters {
  page: number;
  pageSize: number;
  brokerId?: string;
  accountId?: string;
  assetId?: string;
  types: ModelsTransactionType[];
  from?: string;
  to?: string;
  search?: string;
  sort: TransactionSort;
}

export function defaultFilters(): TransactionFilters {
  return {page: 1, pageSize: DEFAULT_PAGE_SIZE, types: [], sort: DEFAULT_SORT};
}

function single(value: unknown): string | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined;
}

function positiveInt(value: unknown): number | undefined {
  const v = single(value);
  if (!v || !/^\d+$/.test(v)) {
    return undefined;
  }
  const n = Number(v);
  return n > 0 ? n : undefined;
}

function isSort(value: string | undefined): value is TransactionSort {
  return !!value && (SORT_FIELDS as readonly string[]).includes(value.replace(/^-/, ''));
}

/** Reads the list state from the URL query params (invalid values fall back to defaults). */
export function queryParamsToFilters(params: Params): TransactionFilters {
  const filters = defaultFilters();
  filters.page = positiveInt(params['page']) ?? 1;
  const pageSize = positiveInt(params['page_size']);
  filters.pageSize = pageSize && PAGE_SIZES.includes(pageSize) ? pageSize : DEFAULT_PAGE_SIZE;
  filters.brokerId = single(params['broker_id']);
  filters.accountId = single(params['account_id']);
  filters.assetId = single(params['asset_id']);
  const rawTypes = params['type'];
  const types = (Array.isArray(rawTypes) ? rawTypes : rawTypes ? [rawTypes] : []) as string[];
  filters.types = types.filter((t): t is ModelsTransactionType => (TRANSACTION_TYPES as string[]).includes(t));
  const from = single(params['from']);
  filters.from = from && fromIsoDay(from) ? from : undefined;
  const to = single(params['to']);
  filters.to = to && fromIsoDay(to) ? to : undefined;
  filters.search = single(params['search']);
  const sort = single(params['sort']);
  filters.sort = isSort(sort) ? sort : DEFAULT_SORT;
  return filters;
}

/** Writes the list state to URL query params (default values are omitted to keep the URL short). */
export function filtersToQueryParams(filters: TransactionFilters): Params {
  const params: Params = {};
  if (filters.page > 1) params['page'] = String(filters.page);
  if (filters.pageSize !== DEFAULT_PAGE_SIZE) params['page_size'] = String(filters.pageSize);
  if (filters.brokerId) params['broker_id'] = filters.brokerId;
  if (filters.accountId) params['account_id'] = filters.accountId;
  if (filters.assetId) params['asset_id'] = filters.assetId;
  if (filters.types.length) params['type'] = [...filters.types];
  if (filters.from) params['from'] = filters.from;
  if (filters.to) params['to'] = filters.to;
  if (filters.search) params['search'] = filters.search;
  if (filters.sort !== DEFAULT_SORT) params['sort'] = filters.sort;
  return params;
}

/** Converts the list state to the API arguments (days -> RFC 3339 UTC, "to" inclusive until the end of the day). */
export function filtersToQuery(filters: TransactionFilters, withPagination = true): TransactionQuery {
  const from = fromIsoDay(filters.from);
  const to = fromIsoDay(filters.to);
  return {
    page: withPagination ? filters.page : undefined,
    pageSize: withPagination ? filters.pageSize : undefined,
    brokerId: filters.brokerId,
    accountId: filters.accountId,
    assetId: filters.assetId,
    type: filters.types.length ? filters.types : undefined,
    from: from ? toUtcMidnightIso(from) : undefined,
    to: to ? toUtcEndOfDayIso(to) : undefined,
    search: filters.search,
    sort: filters.sort,
  };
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
