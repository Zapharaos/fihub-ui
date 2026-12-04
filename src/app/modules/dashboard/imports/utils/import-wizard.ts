import {ModelsImportRow, ModelsImportRowStatus, ModelsTransactionType} from "@core/api";

/** Mapping of the generic preset, sent as JSON in the `mapping` form field (not described in the swagger). */
export interface ModelsImportMapping {
  date?: string;
  type?: string;
  asset_symbol?: string;
  asset_isin?: string;
  quantity?: string;
  price?: string;
  price_unit?: string;
  currency?: string;
  fee?: string;
  fee_currency?: string;
  external_id?: string;
  notes?: string;
  date_format?: string;
  decimal_separator?: string;
  default_type?: ModelsTransactionType;
  default_currency?: string;
  type_values?: Record<string, ModelsTransactionType>;
}

/** Steps of the import wizard. */
export enum ImportStep {
  Upload = 1,
  Mapping = 2,
  Preview = 3,
  Result = 4,
}

/** Max size of an imported file (also enforced by the backend). */
export const MAX_IMPORT_FILE_SIZE = 10 * 1024 * 1024;
export const IMPORT_FORMATS = ['csv', 'xlsx'] as const;
export type ImportFormat = typeof IMPORT_FORMATS[number];
export const IMPORT_ACCEPT = '.csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Preset ids with a special meaning. */
export const AUTO_PRESET = 'auto';
export const GENERIC_PRESET = 'generic';

export const ROW_STATUSES: ModelsImportRowStatus[] = Object.values(ModelsImportRowStatus);

export type FileError = 'file-required' | 'file-too-large' | 'file-format' | 'file-empty';

/** Format of a file from its name (csv / xlsx), or null if not supported. */
export function importFileFormat(name: string | null | undefined): ImportFormat | null {
  const ext = (name ?? '').toLowerCase().split('.').pop();
  return (IMPORT_FORMATS as readonly string[]).includes(ext ?? '') ? ext as ImportFormat : null;
}

/** Client-side checks of the imported file (the backend checks again). */
export function validateImportFile(file: File | null | undefined): FileError | null {
  if (!file) {
    return 'file-required';
  }
  if (!importFileFormat(file.name)) {
    return 'file-format';
  }
  if (file.size === 0) {
    return 'file-empty';
  }
  if (file.size > MAX_IMPORT_FILE_SIZE) {
    return 'file-too-large';
  }
  return null;
}

/** Step shown after the upload step: the generic preset needs a column mapping first. */
export function stepAfterUpload(preset: string | null | undefined): ImportStep {
  return preset === GENERIC_PRESET ? ImportStep.Mapping : ImportStep.Preview;
}

/** Step shown by the "back" button (no way back once the import is committed). */
export function previousStep(step: ImportStep, preset: string | null | undefined): ImportStep {
  switch (step) {
    case ImportStep.Preview:
      return preset === GENERIC_PRESET ? ImportStep.Mapping : ImportStep.Upload;
    case ImportStep.Mapping:
      return ImportStep.Upload;
    case ImportStep.Result:
      return ImportStep.Result;
    default:
      return ImportStep.Upload;
  }
}

/** Only new rows can be imported, hence excluded: duplicates and errors are always skipped by the backend. */
export function isSelectable(row: ModelsImportRow): boolean {
  return row.status === ModelsImportRowStatus.ImportRowNew;
}

/** Lines to send as `skip_lines`: the excluded rows that would otherwise be imported, sorted. */
export function computeSkipLines(rows: ModelsImportRow[], excluded: ReadonlySet<number>): number[] {
  return rows
    .filter(row => isSelectable(row) && row.line !== undefined && excluded.has(row.line))
    .map(row => row.line as number)
    .sort((a, b) => a - b);
}

/** Number of rows that will actually be imported. */
export function importableCount(rows: ModelsImportRow[], excluded: ReadonlySet<number>): number {
  return rows.filter(row => isSelectable(row) && !excluded.has(row.line as number)).length;
}

/** Rows matching the selected statuses (all rows when none is selected). */
export function filterRows(rows: ModelsImportRow[], statuses: ModelsImportRowStatus[]): ModelsImportRow[] {
  return statuses.length ? rows.filter(row => statuses.includes(row.status as ModelsImportRowStatus)) : rows;
}

/** Returns a new set with the line toggled (immutable, for change detection). */
export function toggleLine(excluded: ReadonlySet<number>, line: number, include: boolean): Set<number> {
  const next = new Set(excluded);
  if (include) {
    next.delete(line);
  } else {
    next.add(line);
  }
  return next;
}

// Mapping (generic preset)

/** File columns mapped to a transaction field. */
export const MAPPING_FIELDS = [
  {key: 'date', required: true},
  {key: 'type', required: false},
  {key: 'asset_symbol', required: true},
  {key: 'asset_isin', required: false},
  {key: 'quantity', required: true},
  {key: 'price', required: false},
  {key: 'price_unit', required: false},
  {key: 'currency', required: false},
  {key: 'fee', required: false},
  {key: 'fee_currency', required: false},
  {key: 'external_id', required: false},
  {key: 'notes', required: false},
] as const;
export type MappingFieldKey = typeof MAPPING_FIELDS[number]['key'];

/** Date layouts proposed (Go layouts, see the backend), free input is also allowed. */
export const DATE_FORMATS = [
  'auto',
  '2006-01-02',
  '2006-01-02 15:04:05',
  '2006-01-02T15:04:05Z07:00',
  '02/01/2006',
  '02/01/2006 15:04',
  '01/02/2006',
  '02.01.2006',
];
export const DECIMAL_SEPARATORS = ['.', ','] as const;

export interface TypeValue {
  value: string;
  type: ModelsTransactionType | null;
}

/** State of the mapping step. */
export interface MappingModel {
  columns: Partial<Record<MappingFieldKey, string | null>>;
  date_format: string;
  decimal_separator: '.' | ',';
  default_type: ModelsTransactionType | null;
  default_currency: string;
  type_values: TypeValue[];
}

export function defaultMapping(): MappingModel {
  return {columns: {}, date_format: 'auto', decimal_separator: '.', default_type: null, default_currency: '', type_values: []};
}

/** Missing required columns (a type column is not required when a default type is set). */
export function missingMappingFields(model: MappingModel): MappingFieldKey[] {
  return MAPPING_FIELDS
    .filter(field => field.required && !model.columns[field.key]?.trim())
    .map(field => field.key);
}

/** Converts the mapping step to the API mapping (empty values are left out). */
export function buildMapping(model: MappingModel): ModelsImportMapping {
  const mapping: ModelsImportMapping = {};
  for (const field of MAPPING_FIELDS) {
    const column = model.columns[field.key]?.trim();
    if (column) {
      (mapping as Record<string, unknown>)[field.key] = column;
    }
  }
  mapping.date_format = model.date_format?.trim() || 'auto';
  mapping.decimal_separator = model.decimal_separator;
  if (model.default_type) {
    mapping.default_type = model.default_type;
  }
  const currency = model.default_currency?.trim().toUpperCase();
  if (currency) {
    mapping.default_currency = currency;
  }
  const typeValues: Record<string, ModelsTransactionType> = {};
  for (const tv of model.type_values) {
    if (tv.value.trim() && tv.type) {
      typeValues[tv.value.trim()] = tv.type;
    }
  }
  if (Object.keys(typeValues).length) {
    mapping.type_values = typeValues;
  }
  return mapping;
}

/**
 * Reads the header of a CSV file (first line), with the same separators as the backend (`,` `;` tab).
 * Used to propose the columns in the mapping step.
 */
export function parseCsvHeader(text: string): string[] {
  const firstLine = text.replace(/^\uFEFF/, '').split(/\r?\n/)[0] ?? '';
  if (!firstLine.trim()) {
    return [];
  }
  const separators = [',', ';', '\t'];
  const separator = separators
    .map(sep => ({sep, count: firstLine.split(sep).length}))
    .sort((a, b) => b.count - a.count)[0].sep;
  const columns: string[] = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < firstLine.length; i++) {
    const c = firstLine[i];
    if (c === '"') {
      if (quoted && firstLine[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (c === separator && !quoted) {
      columns.push(current.trim());
      current = '';
    } else {
      current += c;
    }
  }
  columns.push(current.trim());
  return columns.filter(column => column !== '');
}

/** Guesses the mapping from the column names (case-insensitive, fr/en names). */
export function guessColumns(columns: string[]): MappingModel['columns'] {
  const aliases: Record<MappingFieldKey, string[]> = {
    date: ['date', 'time', 'datetime', 'date(utc)', 'timestamp'],
    type: ['type', 'side', 'operation', 'transaction type'],
    asset_symbol: ['symbol', 'asset', 'ticker', 'coin', 'actif', 'symbole'],
    asset_isin: ['isin'],
    quantity: ['quantity', 'amount', 'qty', 'quantité', 'quantite', 'executed'],
    price: ['total', 'price', 'montant', 'prix'],
    price_unit: ['unit price', 'price unit', 'prix unitaire'],
    currency: ['currency', 'devise', 'quote'],
    fee: ['fee', 'fees', 'frais', 'commission'],
    fee_currency: ['fee currency', 'fee coin', 'devise des frais'],
    external_id: ['id', 'transaction id', 'order id', 'reference', 'référence'],
    notes: ['notes', 'note', 'comment', 'description'],
  };
  const result: MappingModel['columns'] = {};
  const used = new Set<string>();
  for (const field of MAPPING_FIELDS) {
    const match = columns.find(c => !used.has(c) && aliases[field.key].includes(c.trim().toLowerCase()));
    if (match) {
      result[field.key] = match;
      used.add(match);
    }
  }
  return result;
}
