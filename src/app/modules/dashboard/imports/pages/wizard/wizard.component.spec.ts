import {of, throwError} from 'rxjs';
import {ImportStep} from '@modules/dashboard/imports/utils/import-wizard';
import {WizardComponent} from './wizard.component';

describe('Import WizardComponent', () => {
  let importsService: { listImportPresets: jest.Mock, getImportTemplate: jest.Mock, previewImport: jest.Mock, commitImport: jest.Mock };
  let notificationService: { showToastSuccess: jest.Mock, showToastError: jest.Mock, showToastWarn: jest.Mock };
  let component: WizardComponent;

  const preview = {
    id: 'p1', account_id: 'acc1', preset: 'binance_trades', filename: 'trades.csv', columns: ['Date', 'Pair'],
    rows: [
      {line: 2, status: 'new'},
      {line: 3, status: 'new'},
      {line: 4, status: 'duplicate'},
      {line: 5, status: 'error', errors: ['type-unknown']},
    ],
    summary: {total: 4, new: 2, duplicate: 1, error: 1, assets_to_create: 0},
  };

  beforeEach(() => {
    importsService = {
      listImportPresets: jest.fn().mockReturnValue(of([{id: 'generic', name: 'Generic', validated: true}])),
      getImportTemplate: jest.fn().mockReturnValue(of({body: new Blob(['a']), headers: {get: () => 'attachment; filename="template.csv"'}})),
      previewImport: jest.fn().mockReturnValue(of(preview)),
      commitImport: jest.fn().mockReturnValue(of({id: 'p1', imported: 1, skipped: 1, duplicates: 1, errors: 1})),
    };
    notificationService = {showToastSuccess: jest.fn(), showToastError: jest.fn(), showToastWarn: jest.fn()};
    const brokerImageService = {
      getAccountsWithImages: jest.fn().mockReturnValue(of([{id: 'acc1', name: 'Spot', broker: {id: 'b1', name: 'Binance'}}])),
    };
    const translateService = {getCurrentLang: () => 'fr', instant: jest.fn((key: string) => key === 'imports.row-errors.type-unknown' ? 'Type inconnu' : key)};
    const route = {snapshot: {queryParamMap: {get: () => 'acc1'}}};
    component = new WizardComponent(
      importsService as never, brokerImageService as never, notificationService as never, translateService as never, route as never, document,
    );
    component.ngOnInit();
  });

  it('should download the template in the current language', () => {
    URL.createObjectURL = jest.fn().mockReturnValue('blob:x');
    URL.revokeObjectURL = jest.fn();
    component.downloadTemplate('xlsx');
    expect(importsService.getImportTemplate).toHaveBeenCalledWith('xlsx', 'fr', 'response', false, expect.anything());
    expect(component.templateLoading).toBeNull();
  });

  const selectFile = (name = 'trades.csv', size = 100) => component.setFile({name, size} as File);

  it('should preselect the account from the URL and load the presets', () => {
    expect(component.accountId).toBe('acc1');
    expect(component.accountGroups[0].items[0].id).toBe('acc1');
    expect(component.presetOptions.map(p => p.id)).toEqual(['auto', 'generic']);
  });

  it('should refuse a too large file before uploading', () => {
    selectFile('big.xlsx', 11 * 1024 * 1024);
    expect(component.fileError).toBe('file-too-large');
    expect(component.canContinueUpload()).toBe(false);
    component.next();
    expect(importsService.previewImport).not.toHaveBeenCalled();
    expect(component.step).toBe(ImportStep.Upload);
  });

  it('should go straight to the preview with a preset', () => {
    selectFile();
    component.next();
    expect(importsService.previewImport).toHaveBeenCalledWith(expect.objectContaining({name: 'trades.csv'}), 'acc1', 'auto', undefined);
    expect(component.step).toBe(ImportStep.Preview);
    expect(component.toImport).toBe(2);

    component.back();
    expect(component.step).toBe(ImportStep.Upload);
  });

  it('should go through the mapping with the generic preset', () => {
    selectFile('trades.xlsx');
    component.preset = 'generic';
    component.next();
    expect(component.step).toBe(ImportStep.Mapping);
    // XLSX: the columns come from a preview without mapping
    expect(importsService.previewImport).toHaveBeenLastCalledWith(expect.anything(), 'acc1', 'generic');
    expect(component.columns).toEqual(['Date', 'Pair']);
    expect(component.mapping.columns.date).toBe('Date');

    // Required columns missing: no preview
    importsService.previewImport.mockClear();
    component.submitMapping();
    expect(importsService.previewImport).not.toHaveBeenCalled();

    component.mapping.columns = {date: 'Date', asset_symbol: 'Pair', quantity: 'Qty'};
    component.submitMapping();
    expect(importsService.previewImport).toHaveBeenCalledWith(expect.anything(), 'acc1', 'generic', expect.stringContaining('"asset_symbol":"Pair"'));
    expect(component.step).toBe(ImportStep.Preview);

    component.back();
    expect(component.step).toBe(ImportStep.Mapping);
  });

  it('should fall back to the mapping when the format is not detected', () => {
    importsService.previewImport.mockReturnValueOnce(throwError(() => ({status: 400, error: {message: 'preset-not-detected'}})));
    selectFile('unknown.xlsx');
    component.next();
    expect(component.preset).toBe('generic');
    expect(component.step).toBe(ImportStep.Mapping);
    expect(notificationService.showToastWarn).toHaveBeenCalledWith('imports.errors.preset-not-detected');
  });

  it('should commit without the excluded lines and show the result', () => {
    selectFile();
    component.next();
    const [row2, , row4] = component.visibleRows;
    component.setIncluded(row2, false);
    component.setIncluded(row4, false); // duplicate: not selectable
    expect(component.toImport).toBe(1);

    component.commit();
    expect(importsService.commitImport).toHaveBeenCalledWith('p1', {skip_lines: [2]});
    expect(component.step).toBe(ImportStep.Result);
    expect(component.result?.imported).toBe(1);
    expect(component.back).toBeDefined();
    component.back();
    expect(component.step).toBe(ImportStep.Result);
  });

  it('should exclude and include all visible rows', () => {
    selectFile();
    component.next();
    component.onStatusFilterChange(['new']);
    expect(component.visibleRows).toHaveLength(2);
    component.setAllIncluded(false);
    expect(component.toImport).toBe(0);
    expect(component.skipLines).toEqual([2, 3]);
    component.commit();
    expect(importsService.commitImport).not.toHaveBeenCalled();
    component.setAllIncluded(true);
    expect(component.toImport).toBe(2);
  });

  it('should go back to the upload when the preview expired', () => {
    importsService.commitImport.mockReturnValueOnce(throwError(() => ({status: 404, error: {message: 'import-not-found'}})));
    selectFile();
    component.next();
    component.commit();
    expect(component.step).toBe(ImportStep.Upload);
    expect(component.preview).toBeNull();
  });

  it('should translate the row errors', () => {
    expect(component.rowErrorLabel('type-unknown')).toBe('Type inconnu');
    expect(component.rowErrorLabel('weird-code')).toBe('weird-code');
  });
});
