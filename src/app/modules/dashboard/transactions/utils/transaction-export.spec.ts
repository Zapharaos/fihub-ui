import {defaultFilters} from './transaction-filters';
import {
  defaultExportOptions,
  EXPORT_PRESET_COLUMNS,
  exportArgs,
  exportFilename,
  isExcelFr,
  withExcelFr
} from './transaction-export';

describe('transaction export options', () => {
  const filters = {...defaultFilters(), accountIds: ['a1'], types: ['BUY' as const], from: '2026-01-01', to: '2026-01-31', search: 'apple'};

  it('should default to the Excel FR flavor in French', () => {
    expect(isExcelFr(defaultExportOptions('fr'))).toBe(true);
    expect(isExcelFr(defaultExportOptions('en'))).toBe(false);
    expect(isExcelFr(withExcelFr({...defaultExportOptions('en'), format: 'xlsx'}))).toBe(true);
    expect(defaultExportOptions('en', filters).from).toBe('2026-01-01');
  });

  it('should send the filters, the preset and the CSV options by name', () => {
    const args = exportArgs({...defaultExportOptions('fr', filters), preset: 'tax'}, filters, 'fr');
    expect(args).toEqual(expect.objectContaining({
      format: 'csv', preset: 'tax', columns: undefined, delimiter: 'semicolon', decimalSeparator: 'comma', header: undefined,
      accountId: ['a1'], type: ['BUY'], search: 'apple', from: '2026-01-01T00:00:00Z', to: '2026-01-31T23:59:59Z', lang: 'fr', sort: '-date',
    }));
  });

  it('should let the columns override the preset and omit CSV options for other formats', () => {
    const args = exportArgs({
      ...defaultExportOptions('en'), format: 'xlsx', columnsMode: 'custom', preset: 'compact', columns: ['date', 'id'], header: false,
    }, defaultFilters());
    expect(args.preset).toBeUndefined();
    expect(args.columns).toEqual(['date', 'id']);
    expect(args.delimiter).toBeUndefined();
    expect(args.decimalSeparator).toBeUndefined();
    expect(args.header).toBeUndefined();
  });

  it('should send header=false for CSV only when unchecked', () => {
    expect(exportArgs({...defaultExportOptions('en'), header: false}, defaultFilters()).header).toBe(false);
  });

  it('should ignore the list filters on request but keep the dialog period', () => {
    const args = exportArgs({...defaultExportOptions('en'), useFilters: false, from: '2025-01-01', to: undefined}, filters);
    expect(args.accountId).toBeUndefined();
    expect(args.search).toBeUndefined();
    expect(args.from).toBe('2025-01-01T00:00:00Z');
    expect(args.to).toBeUndefined();
  });

  it('should fall back to the full preset with an empty custom selection', () => {
    const args = exportArgs({...defaultExportOptions('en'), columnsMode: 'custom', columns: []}, defaultFilters());
    expect(args.columns).toBeUndefined();
    expect(args.preset).toBeUndefined();
    expect(EXPORT_PRESET_COLUMNS.compact).toContain('fee');
  });

  it('should compute a default export filename', () => {
    expect(exportFilename(null, 'xlsx', new Date(2026, 11, 4))).toBe('transactions-20261204.xlsx');
    expect(exportFilename("attachment; filename*=UTF-8''export%20a.csv", 'csv')).toBe('export a.csv');
  });
});
