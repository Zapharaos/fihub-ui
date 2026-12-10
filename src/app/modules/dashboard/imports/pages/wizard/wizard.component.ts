import {Component, Inject, OnInit} from '@angular/core';
import {DOCUMENT} from '@angular/common';
import {FormsModule} from "@angular/forms";
import {ActivatedRoute, RouterLink} from "@angular/router";
import {TranslatePipe, TranslateService} from "@ngx-translate/core";
import {finalize} from "rxjs";
import {Stepper, StepList, Step, StepPanels, StepPanel} from "primeng/stepper";
import {Button} from "primeng/button";
import {Select} from "primeng/select";
import {SelectButton} from "primeng/selectbutton";
import {TableModule} from "primeng/table";
import {Tag} from "primeng/tag";
import {Checkbox} from "primeng/checkbox";
import {Message} from "primeng/message";
import {InputText} from "primeng/inputtext";
import {
  ImportsService,
  ModelsImportPresetInfo,
  ModelsImportPreview,
  ModelsImportResult,
  ModelsImportRow,
  ModelsImportRowStatus,
} from "@core/api";
import {
  DashboardContentLayoutComponent
} from "@modules/dashboard/layouts/dashboard-content-layout/dashboard-content-layout.component";
import {AccountSelectComponent} from "@shared/components/account-select/account-select.component";
import {BrokerImageService} from "@shared/services/broker-image.service";
import {NotificationService} from "@shared/services/notification.service";
import {handleErrors, ResponseError} from "@shared/utils/errors";
import {AccountGroup, groupAccountsByBroker} from "@shared/utils/accounts";
import {COMMON_CURRENCIES} from "@shared/utils/currency";
import {TRANSACTION_TYPES, transactionTypeLabel, transactionTypeSeverity} from "@shared/utils/transaction-types";
import {UtcDatePipe} from "@shared/pipes/utc-date.pipe";
import {DecimalAmountPipe} from "@shared/pipes/decimal-amount.pipe";
import {
  AUTO_PRESET,
  buildMapping,
  computeSkipLines,
  DATE_FORMATS,
  DECIMAL_SEPARATORS,
  defaultMapping,
  FileError,
  filterRows,
  GENERIC_PRESET,
  guessColumns,
  IMPORT_ACCEPT,
  importableCount,
  importFileFormat,
  ImportStep,
  isSelectable,
  MAPPING_FIELDS,
  MappingModel,
  MAX_IMPORT_FILE_SIZE,
  missingMappingFields,
  parseCsvHeader,
  previousStep,
  ROW_STATUSES,
  stepAfterUpload,
  toggleLine,
  validateImportFile,
} from "@modules/dashboard/imports/utils/import-wizard";

import {TransactionTypeComponent} from "@shared/components/transaction-type/transaction-type.component";
/** Error codes of the preview / commit endpoints that bring the user back to a given step. */
const PRESET_NOT_DETECTED = ['preset-not-detected'];
const PREVIEW_EXPIRED = ['import-not-found'];

@Component({
  selector: 'app-import-wizard',
  imports: [TransactionTypeComponent, 
    DashboardContentLayoutComponent,
    FormsModule,
    RouterLink,
    TranslatePipe,
    Stepper, StepList, Step, StepPanels, StepPanel,
    Button,
    Select,
    SelectButton,
    TableModule,
    Tag,
    Checkbox,
    Message,
    InputText,
    AccountSelectComponent,
    UtcDatePipe,
    DecimalAmountPipe,
  ],
  templateUrl: './wizard.component.html',
})
export class WizardComponent implements OnInit {

  protected readonly Step = ImportStep;
  protected readonly accept = IMPORT_ACCEPT;
  protected readonly maxSizeMiB = MAX_IMPORT_FILE_SIZE / 1024 / 1024;
  protected readonly mappingFields = MAPPING_FIELDS;
  protected readonly dateFormats = DATE_FORMATS;
  protected readonly decimalSeparators = DECIMAL_SEPARATORS.map(s => ({label: s === '.' ? '1234.56' : '1234,56', value: s}));
  protected readonly transactionTypes = TRANSACTION_TYPES;
  protected readonly transactionTypeLabel = transactionTypeLabel;
  protected readonly transactionTypeSeverity = transactionTypeSeverity;
  protected readonly currencies = COMMON_CURRENCIES;
  protected readonly isSelectable = isSelectable;
  protected readonly statusOptions = ROW_STATUSES.map(status => ({value: status, label: `imports.status.${status}`}));

  step: ImportStep = ImportStep.Upload;
  loading = false;

  // Step 1
  accountGroups: AccountGroup[] = [];
  accountsLoading = true;
  accountId: string | null = null;
  presets: ModelsImportPresetInfo[] = [];
  preset: string = AUTO_PRESET;
  file: File | null = null;
  fileError: FileError | null = null;
  dragOver = false;

  // Step 2
  mapping: MappingModel = defaultMapping();
  columns: string[] = [];

  templateLoading: 'csv' | 'xlsx' | null = null;

  // Step 3
  preview: ModelsImportPreview | null = null;
  statusFilter: ModelsImportRowStatus[] = [];
  visibleRows: ModelsImportRow[] = [];
  excluded = new Set<number>();

  // Step 4
  result: ModelsImportResult | null = null;

  constructor(
    private importsService: ImportsService,
    private brokerImageService: BrokerImageService,
    private notificationService: NotificationService,
    private translateService: TranslateService,
    private route: ActivatedRoute,
    @Inject(DOCUMENT) private document: Document,
  ) {}

  ngOnInit(): void {
    this.accountId = this.route.snapshot.queryParamMap?.get('account_id') ?? null;
    this.loadAccounts();
    this.loadPresets();
  }

  loadAccounts() {
    this.accountsLoading = true;
    this.brokerImageService.getAccountsWithImages(false).pipe(finalize(() => {
      this.accountsLoading = false;
    })).subscribe({
      next: accounts => {
        this.accountGroups = groupAccountsByBroker(accounts);
        if (this.accountId && !accounts.some(a => a.id === this.accountId)) {
          this.accountId = null;
        }
      },
      error: (error: ResponseError) => handleErrors(error, this.notificationService),
    });
  }

  /** Downloads the import template (localized headers, recognized and mapped automatically on upload). */
  downloadTemplate(format: 'csv' | 'xlsx') {
    this.templateLoading = format;
    this.importsService.getImportTemplate(format, this.translateService.getCurrentLang() ?? undefined, 'response', false, {
      httpHeaderAccept: format === 'csv' ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }).pipe(finalize(() => this.templateLoading = null)).subscribe({
      next: response => {
        if (!response.body) {
          return;
        }
        const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(response.headers.get('Content-Disposition') ?? '');
        const url = URL.createObjectURL(response.body);
        const link = this.document.createElement('a');
        link.href = url;
        link.download = match ? decodeURIComponent(match[1]) : `import-template.${format}`;
        this.document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      },
      error: (error: ResponseError) => handleErrors(error, this.notificationService),
    });
  }

  loadPresets() {
    this.importsService.listImportPresets().subscribe({
      next: presets => this.presets = presets,
      error: (error: ResponseError) => handleErrors(error, this.notificationService),
    });
  }

  /** Preset options: automatic detection first. */
  get presetOptions(): ModelsImportPresetInfo[] {
    return [{id: AUTO_PRESET, name: this.translateService.instant('imports.wizard.preset-auto'), validated: true}, ...this.presets];
  }

  get isGeneric(): boolean {
    return this.preset === GENERIC_PRESET;
  }

  // Step 1 : account, file, preset

  onFileInput(event: Event) {
    const input = event.target as HTMLInputElement;
    this.setFile(input.files?.[0] ?? null);
    // Allow re-selecting the same file
    input.value = '';
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    this.dragOver = true;
  }

  onDragLeave() {
    this.dragOver = false;
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    this.dragOver = false;
    this.setFile(event.dataTransfer?.files?.[0] ?? null);
  }

  setFile(file: File | null) {
    this.fileError = validateImportFile(file);
    this.file = this.fileError ? null : file;
    // A new file invalidates the columns and the preview
    this.columns = [];
    this.preview = null;
  }

  canContinueUpload(): boolean {
    return !!this.accountId && !!this.file && !this.fileError && !this.loading;
  }

  /** Step 1 -> mapping (generic preset) or preview. */
  next() {
    if (!this.canContinueUpload()) {
      return;
    }
    if (stepAfterUpload(this.preset) === ImportStep.Mapping) {
      this.goToMapping();
    } else {
      this.requestPreview();
    }
  }

  // Step 2 : mapping

  goToMapping() {
    this.step = ImportStep.Mapping;
    if (!this.columns.length) {
      this.loadColumns();
    }
  }

  /** Columns of the file: read from the CSV header, or from a preview without mapping (XLSX). */
  loadColumns() {
    const file = this.file;
    if (!file) {
      return;
    }
    if (importFileFormat(file.name) === 'csv' && typeof file.slice === 'function') {
      file.slice(0, 64 * 1024).text().then(text => this.setColumns(parseCsvHeader(text))).catch(() => this.setColumns([]));
      return;
    }
    this.loading = true;
    this.importsService.previewImport(file, this.accountId!, GENERIC_PRESET).pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: preview => this.setColumns(preview.columns ?? []),
      // Columns unknown: they can still be typed in the (editable) selects
      error: () => this.setColumns([]),
    });
  }

  setColumns(columns: string[]) {
    this.columns = columns;
    // Pre-fill the empty fields with the columns that look alike
    const guessed = guessColumns(columns);
    this.mapping = {...this.mapping, columns: {...guessed, ...this.cleanColumns()}};
  }

  private cleanColumns(): MappingModel['columns'] {
    return Object.fromEntries(Object.entries(this.mapping.columns).filter(([, v]) => !!v));
  }

  get missingFields(): string[] {
    return missingMappingFields(this.mapping);
  }

  addTypeValue() {
    this.mapping.type_values = [...this.mapping.type_values, {value: '', type: null}];
  }

  removeTypeValue(index: number) {
    this.mapping.type_values = this.mapping.type_values.filter((_, i) => i !== index);
  }

  submitMapping() {
    if (this.missingFields.length) {
      return;
    }
    this.requestPreview();
  }

  // Step 3 : preview

  requestPreview() {
    if (!this.file || !this.accountId) {
      return;
    }
    const mapping = this.isGeneric ? JSON.stringify(buildMapping(this.mapping)) : undefined;
    this.loading = true;
    this.importsService.previewImport(this.file, this.accountId, this.preset, mapping).pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: preview => this.setPreview(preview),
      error: (error: ResponseError) => this.handlePreviewError(error),
    });
  }

  setPreview(preview: ModelsImportPreview) {
    this.preview = preview;
    if (preview.columns?.length) {
      this.columns = preview.columns;
    }
    this.excluded = new Set();
    this.statusFilter = [];
    this.visibleRows = preview.rows ?? [];
    this.step = ImportStep.Preview;
  }

  handlePreviewError(error: ResponseError) {
    const code = error.error?.message ?? '';
    if (error.status === 400 && PRESET_NOT_DETECTED.includes(code)) {
      // Unknown file layout: fall back to the manual mapping
      this.notificationService.showToastWarn('imports.errors.preset-not-detected');
      this.preset = GENERIC_PRESET;
      this.goToMapping();
      return;
    }
    if (error.status === 400 || error.status === 413) {
      this.showCodeError(error.status === 413 ? 'file-too-large' : code);
      return;
    }
    handleErrors(error, this.notificationService);
  }

  onStatusFilterChange(statuses: ModelsImportRowStatus[] | null) {
    this.statusFilter = statuses ?? [];
    this.visibleRows = filterRows(this.preview?.rows ?? [], this.statusFilter);
  }

  isIncluded(row: ModelsImportRow): boolean {
    return isSelectable(row) && !this.excluded.has(row.line as number);
  }

  setIncluded(row: ModelsImportRow, include: boolean) {
    if (!isSelectable(row) || row.line === undefined) {
      return;
    }
    this.excluded = toggleLine(this.excluded, row.line, include);
  }

  /** Includes / excludes all the selectable rows currently visible. */
  setAllIncluded(include: boolean) {
    let excluded = new Set(this.excluded);
    for (const row of this.visibleRows) {
      if (isSelectable(row) && row.line !== undefined) {
        excluded = toggleLine(excluded, row.line, include);
      }
    }
    this.excluded = excluded;
  }

  get toImport(): number {
    return importableCount(this.preview?.rows ?? [], this.excluded);
  }

  get skipLines(): number[] {
    return computeSkipLines(this.preview?.rows ?? [], this.excluded);
  }

  /** Translated row error ("asset-missing" -> label), the raw code when unknown. */
  rowErrorLabel(code: string): string {
    const key = `imports.row-errors.${code}`;
    const label = this.translateService.instant(key);
    return label === key ? code : label;
  }

  rowStatusSeverity(status: string | undefined): 'success' | 'secondary' | 'danger' | undefined {
    switch (status) {
      case 'new':
        return 'success';
      case 'duplicate':
        return 'secondary';
      case 'error':
        return 'danger';
      default:
        return undefined;
    }
  }

  // Step 4 : commit

  commit() {
    if (!this.preview?.id || this.loading || this.toImport === 0) {
      return;
    }
    const skipLines = this.skipLines;
    this.loading = true;
    this.importsService.commitImport(this.preview.id, skipLines.length ? {skip_lines: skipLines} : {}).pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: result => {
        this.result = result;
        this.step = ImportStep.Result;
        this.notificationService.showToastSuccess('imports.messages.commit-success', {count: result.imported ?? 0});
      },
      error: (error: ResponseError) => this.handleCommitError(error),
    });
  }

  handleCommitError(error: ResponseError) {
    const code = error.error?.message ?? '';
    if (error.status === 409) {
      this.showCodeError('import-already-committed');
      return;
    }
    if (error.status === 404 || PREVIEW_EXPIRED.includes(code)) {
      // The preview expired (30 min): upload the file again
      this.showCodeError('preview-expired');
      this.preview = null;
      this.step = ImportStep.Upload;
      return;
    }
    if (error.status === 400) {
      this.showCodeError(code);
      return;
    }
    handleErrors(error, this.notificationService);
  }

  // Navigation

  back() {
    this.step = previousStep(this.step, this.preset);
  }

  restart() {
    this.step = ImportStep.Upload;
    this.file = null;
    this.fileError = null;
    this.preview = null;
    this.result = null;
    this.excluded = new Set();
    this.columns = [];
    this.mapping = defaultMapping();
  }

  private showCodeError(code: string) {
    const key = `imports.errors.${code}`;
    const known = code && this.translateService.instant(key) !== key;
    this.notificationService.showToastError(known ? key : 'http.400.detail', {size: this.maxSizeMiB}, known ? undefined : 'http.400.summary');
  }

  formatSize(size: number | undefined): string {
    const value = size ?? 0;
    return value >= 1024 * 1024 ? `${(value / 1024 / 1024).toFixed(1)} MiB` : `${Math.ceil(value / 1024)} KiB`;
  }
}
