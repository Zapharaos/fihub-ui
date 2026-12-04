import {ModelsImportRow} from '@core/api';
import {
  buildMapping,
  computeSkipLines,
  defaultMapping,
  filterRows,
  guessColumns,
  importableCount,
  ImportStep,
  MAX_IMPORT_FILE_SIZE,
  missingMappingFields,
  parseCsvHeader,
  previousStep,
  stepAfterUpload,
  toggleLine,
  validateImportFile,
} from './import-wizard';

const file = (name: string, size: number) => ({name, size}) as File;

const rows: ModelsImportRow[] = [
  {line: 2, status: 'new'},
  {line: 3, status: 'duplicate'},
  {line: 4, status: 'error', errors: ['date-invalid']},
  {line: 5, status: 'new'},
  {line: 6, status: 'new'},
];

describe('import wizard utils', () => {

  it('should check the file on the client side', () => {
    expect(validateImportFile(null)).toBe('file-required');
    expect(validateImportFile(file('export.pdf', 10))).toBe('file-format');
    expect(validateImportFile(file('export.csv', 0))).toBe('file-empty');
    expect(validateImportFile(file('export.CSV', MAX_IMPORT_FILE_SIZE + 1))).toBe('file-too-large');
    expect(validateImportFile(file('export.xlsx', MAX_IMPORT_FILE_SIZE))).toBeNull();
  });

  it('should go through the mapping step only for the generic preset', () => {
    expect(stepAfterUpload('generic')).toBe(ImportStep.Mapping);
    expect(stepAfterUpload('auto')).toBe(ImportStep.Preview);
    expect(stepAfterUpload('binance_trades')).toBe(ImportStep.Preview);

    expect(previousStep(ImportStep.Preview, 'generic')).toBe(ImportStep.Mapping);
    expect(previousStep(ImportStep.Preview, 'auto')).toBe(ImportStep.Upload);
    expect(previousStep(ImportStep.Mapping, 'generic')).toBe(ImportStep.Upload);
    expect(previousStep(ImportStep.Result, 'auto')).toBe(ImportStep.Result);
  });

  it('should only skip the excluded new rows', () => {
    // 3 (duplicate) and 4 (error) are skipped by the backend anyway, 99 does not exist
    const excluded = new Set([6, 3, 4, 2, 99]);
    expect(computeSkipLines(rows, excluded)).toEqual([2, 6]);
    expect(importableCount(rows, excluded)).toBe(1);
    expect(importableCount(rows, new Set())).toBe(3);
    expect(computeSkipLines(rows, new Set())).toEqual([]);
  });

  it('should toggle lines immutably', () => {
    const excluded = new Set<number>();
    const next = toggleLine(excluded, 5, false);
    expect(next).not.toBe(excluded);
    expect([...next]).toEqual([5]);
    expect([...toggleLine(next, 5, true)]).toEqual([]);
  });

  it('should filter rows by status', () => {
    expect(filterRows(rows, [])).toHaveLength(5);
    expect(filterRows(rows, ['error', 'duplicate']).map(r => r.line)).toEqual([3, 4]);
  });

  it('should build the generic mapping', () => {
    const model = defaultMapping();
    expect(missingMappingFields(model)).toEqual(['date', 'asset_symbol', 'quantity']);
    model.columns = {date: 'Date', asset_symbol: ' Ticker ', quantity: 'Qty', fee: '', type: 'Side'};
    model.decimal_separator = ',';
    model.default_currency = 'eur';
    model.type_values = [{value: 'Achat', type: 'BUY'}, {value: '', type: 'SELL'}, {value: 'Vente', type: null}];
    expect(missingMappingFields(model)).toEqual([]);
    expect(buildMapping(model)).toEqual({
      date: 'Date', type: 'Side', asset_symbol: 'Ticker', quantity: 'Qty',
      date_format: 'auto', decimal_separator: ',', default_currency: 'EUR', type_values: {Achat: 'BUY'},
    });
  });

  it('should read the CSV header', () => {
    expect(parseCsvHeader('\uFEFFDate;Ticker;"Qty; total";Fee\r\n1;2;3;4')).toEqual(['Date', 'Ticker', 'Qty; total', 'Fee']);
    expect(parseCsvHeader('a,b,c\n')).toEqual(['a', 'b', 'c']);
    expect(parseCsvHeader('a\tb')).toEqual(['a', 'b']);
    expect(parseCsvHeader('')).toEqual([]);
  });

  it('should guess the columns from their names', () => {
    expect(guessColumns(['Date', 'Symbol', 'Amount', 'Fee', 'Other'])).toEqual({
      date: 'Date', asset_symbol: 'Symbol', quantity: 'Amount', fee: 'Fee',
    });
  });
});

describe('deleted transactions header', () => {
  it('should read the X-Deleted-Transactions header', () => {
    const {deletedTransactions} = jest.requireActual('@modules/dashboard/imports/pages/history/history.component');
    expect(deletedTransactions('12')).toBe(12);
    expect(deletedTransactions(null)).toBeNull();
    expect(deletedTransactions('abc')).toBeNull();
  });
});
