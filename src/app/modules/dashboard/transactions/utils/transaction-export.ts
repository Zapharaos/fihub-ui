import {toIsoDay} from "@shared/utils/date";
import {filtersToQuery, TransactionFilters} from "./transaction-filters";

export type ExportFormat = 'csv' | 'xlsx' | 'json';
export type ExportPreset = 'full' | 'compact' | 'tax';
export type ExportDelimiter = 'comma' | 'semicolon' | 'tab' | 'pipe';
export type ExportDecimalSeparator = 'dot' | 'comma';

export const EXPORT_FORMATS: ExportFormat[] = ['csv', 'xlsx', 'json'];
export const EXPORT_PRESETS: ExportPreset[] = ['full', 'compact', 'tax'];
export const EXPORT_DELIMITERS: ExportDelimiter[] = ['comma', 'semicolon', 'tab', 'pipe'];

export const EXPORT_MIME_TYPES: Record<ExportFormat, string> = {
  csv: 'text/csv',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  json: 'application/json',
};

/** Exportable columns, in the backend order (labels: transactions.export.columns.<key>). */
export const EXPORT_COLUMNS = [
  'date', 'type', 'broker', 'account', 'asset_symbol', 'asset_name', 'asset_type', 'isin', 'quantity', 'price_unit', 'price',
  'currency', 'fee', 'fee_currency', 'source', 'notes', 'external_id',
] as const;
/** Columns only exported when picked explicitly. */
export const EXPORT_EXTRA_COLUMNS = ['id', 'account_id', 'asset_id', 'import_filename', 'sync_run_id'] as const;
export type ExportColumn = typeof EXPORT_COLUMNS[number] | typeof EXPORT_EXTRA_COLUMNS[number];

/** Columns of each preset (mirrors the backend, used to prefill the column picker). */
export const EXPORT_PRESET_COLUMNS: Record<ExportPreset, ExportColumn[]> = {
  full: [...EXPORT_COLUMNS],
  compact: ['date', 'type', 'account', 'asset_symbol', 'quantity', 'price_unit', 'price', 'currency', 'fee'],
  tax: ['date', 'type', 'account', 'asset_symbol', 'asset_name', 'isin', 'quantity', 'price_unit', 'price', 'fee', 'currency'],
};

/** Where the export dialog is opened: the transactions list, or the brokers / accounts / assets lists (selection tree). */
export type ExportKind = 'transactions' | 'brokers' | 'accounts' | 'assets';
/** What is exported: transactions (GET /transaction/export) or positions (GET /export/positions). */
export type ExportContent = 'transactions' | 'positions';

export interface ExportKindConfig {
  columns: readonly string[];
  extraColumns: readonly string[];
  /** Columns of each preset offered (mirrors the backend). */
  presets: Partial<Record<ExportPreset, readonly string[]>>;
}

const POSITION_COLUMNS = ['asset_symbol', 'asset_name', 'asset_type', 'accounts', 'quantity', 'currency', 'average_cost', 'price',
  'cost_basis', 'market_value', 'unrealized_pnl', 'unrealized_pnl_percent', 'realized_pnl', 'income', 'fees', 'weight'];

export const EXPORT_KINDS: Record<ExportContent, ExportKindConfig> = {
  transactions: {columns: EXPORT_COLUMNS, extraColumns: EXPORT_EXTRA_COLUMNS, presets: EXPORT_PRESET_COLUMNS},
  positions: {columns: POSITION_COLUMNS, extraColumns: ['asset_id'], presets: {
    full: POSITION_COLUMNS,
    compact: ['asset_symbol', 'asset_name', 'quantity', 'average_cost', 'market_value', 'unrealized_pnl', 'unrealized_pnl_percent'],
    tax: ['asset_symbol', 'asset_name', 'asset_type', 'accounts', 'quantity', 'currency', 'average_cost', 'cost_basis', 'realized_pnl', 'income', 'fees'],
  }},
};

export interface ExportOptions {
  format: ExportFormat;
  /** `preset`: one of the presets; `custom`: the picked columns. */
  columnsMode: 'preset' | 'custom';
  preset: ExportPreset;
  columns: string[];
  delimiter: ExportDelimiter;
  decimalSeparator: ExportDecimalSeparator;
  header: boolean;
  /** Apply the current list filters (else: every transaction, period aside). */
  useFilters: boolean;
  /** Calendar days ("YYYY-MM-DD"), override the list period. */
  from?: string;
  to?: string;
}

/** Default options: French users get the "Excel FR" CSV flavor. */
export function defaultExportOptions(lang: string | null | undefined, filters?: TransactionFilters): ExportOptions {
  return {
    format: 'csv', columnsMode: 'preset', preset: 'full', columns: [...EXPORT_PRESET_COLUMNS.full],
    ...CSV_STYLES[defaultCsvStyle(lang)], header: true,
    useFilters: true, from: filters?.from, to: filters?.to,
  };
}

/** CSV styles: what Excel expects to open a CSV in columns, by locale of the spreadsheet. */
export type CsvStyle = 'international' | 'european';
export const CSV_STYLES: Record<CsvStyle, {delimiter: ExportDelimiter; decimalSeparator: ExportDecimalSeparator}> = {
  international: {delimiter: 'comma', decimalSeparator: 'dot'},
  european: {delimiter: 'semicolon', decimalSeparator: 'comma'},
};
/** Languages of the app whose Excel uses decimal commas (and semicolon delimiters). */
const EUROPEAN_CSV_LANGS = ['fr', 'es', 'it', 'ru'];

export function defaultCsvStyle(lang: string | null | undefined): CsvStyle {
  return EUROPEAN_CSV_LANGS.includes((lang ?? '').toLowerCase().slice(0, 2)) ? 'european' : 'international';
}

/** The style the options match (undefined: custom delimiter / decimal separator). */
export function csvStyleOf(options: ExportOptions): CsvStyle | undefined {
  return (Object.keys(CSV_STYLES) as CsvStyle[]).find(style =>
    CSV_STYLES[style].delimiter === options.delimiter && CSV_STYLES[style].decimalSeparator === options.decimalSeparator);
}

/** Arguments of TransactionsService.exportTransactions, by name. */
export interface ExportArgs {
  format: ExportFormat;
  preset?: ExportPreset;
  columns?: string[];
  delimiter?: ExportDelimiter;
  decimalSeparator?: ExportDecimalSeparator;
  header?: boolean;
  accountId?: string[];
  brokerId?: string[];
  assetId?: string[];
  type?: string[];
  source?: string[];
  currency?: string[];
  minAmount?: string;
  maxAmount?: string;
  minQuantity?: string;
  maxQuantity?: string;
  syncRunId?: string;
  importId?: string;
  from?: string;
  to?: string;
  search?: string;
  lang?: string;
  sort?: string;
}

/**
 * Maps the dialog options (and the list filters) to the API arguments.
 * CSV options are only sent for CSV; the columns override the preset; the period of the dialog wins over the list one.
 */
export function exportArgs(options: ExportOptions, filters: TransactionFilters, lang?: string): ExportArgs {
  const period = filtersToQuery({...filters, from: options.from, to: options.to}, false);
  const q = options.useFilters ? filtersToQuery(filters, false) : undefined;
  const csv = options.format === 'csv';
  const custom = options.columnsMode === 'custom' && options.columns.length > 0;
  return {
    format: options.format,
    preset: custom || options.preset === 'full' ? undefined : options.preset,
    columns: custom ? [...options.columns] : undefined,
    delimiter: csv ? options.delimiter : undefined,
    decimalSeparator: csv ? options.decimalSeparator : undefined,
    header: csv && !options.header ? false : undefined,
    accountId: q?.accountId,
    brokerId: q?.brokerId,
    assetId: q?.assetId,
    type: q?.type,
    source: q?.source,
    currency: q?.currency,
    minAmount: q?.minAmount,
    maxAmount: q?.maxAmount,
    minQuantity: q?.minQuantity,
    maxQuantity: q?.maxQuantity,
    syncRunId: q?.syncRunId,
    importId: q?.importId,
    from: period.from,
    to: period.to,
    search: q?.search,
    lang: lang || undefined,
    sort: filters.sort,
  };
}

/**
 * Filename of an export: from the Content-Disposition header when readable, else "<prefix>-YYYYMMDD.<format>".
 */
export function exportFilename(contentDisposition: string | null, format: ExportFormat, now = new Date(), prefix = 'transactions'): string {
  // the exact UTF-8 name (filename*) first, else the ASCII one
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(contentDisposition ?? '');
  if (utf8) {
    return decodeURIComponent(utf8[1]);
  }
  const ascii = /filename="?([^";]+)"?/i.exec(contentDisposition ?? '');
  if (ascii) {
    return ascii[1];
  }
  return `fihub_${prefix}_${toIsoDay(now)}.${format}`;
}
