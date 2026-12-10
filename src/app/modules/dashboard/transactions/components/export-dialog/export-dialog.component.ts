import {Component, DOCUMENT, inject, input, model, signal, effect, untracked} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {HttpResponse} from '@angular/common/http';
import {finalize} from 'rxjs';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {Dialog} from 'primeng/dialog';
import {Button} from 'primeng/button';
import {SelectButton} from 'primeng/selectbutton';
import {Checkbox} from 'primeng/checkbox';
import {DatePicker} from 'primeng/datepicker';
import {ToggleSwitch} from 'primeng/toggleswitch';
import {TransactionsService} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {handleErrors} from '@shared/utils/errors';
import {fromIsoDay, toIsoDay} from '@shared/utils/date';
import {activeFilterCount, TransactionFilters} from '../../utils/transaction-filters';
import {
  defaultExportOptions,
  EXPORT_COLUMNS,
  EXPORT_DELIMITERS,
  EXPORT_EXTRA_COLUMNS,
  EXPORT_FORMATS,
  EXPORT_MIME_TYPES,
  EXPORT_PRESET_COLUMNS,
  EXPORT_PRESETS,
  ExportColumn,
  exportArgs,
  exportFilename,
  ExportOptions,
  isExcelFr,
  withExcelFr
} from '../../utils/transaction-export';

/** Export dialog: format, columns (preset or picker), period, CSV flavor; the list filters are prefilled. */
@Component({
  selector: 'app-transaction-export-dialog',
  imports: [FormsModule, TranslatePipe, Dialog, Button, SelectButton, Checkbox, DatePicker, ToggleSwitch],
  templateUrl: './export-dialog.component.html',
})
export class TransactionExportDialogComponent {
  private readonly transactionsService = inject(TransactionsService);
  private readonly notificationService = inject(NotificationService);
  private readonly translateService = inject(TranslateService);
  private readonly document = inject(DOCUMENT);

  readonly visible = model(false);
  readonly filters = input.required<TransactionFilters>();

  protected readonly exporting = signal(false);
  protected options: ExportOptions = defaultExportOptions('en');
  protected fromDate: Date | null = null;
  protected toDate: Date | null = null;

  protected readonly formats = EXPORT_FORMATS.map(value => ({value, label: value.toUpperCase()}));
  protected readonly presets = EXPORT_PRESETS;
  protected readonly delimiters = EXPORT_DELIMITERS;
  protected readonly columns: ExportColumn[] = [...EXPORT_COLUMNS];
  protected readonly extraColumns: ExportColumn[] = [...EXPORT_EXTRA_COLUMNS];
  protected readonly isExcelFr = isExcelFr;

  constructor() {
    // Reset the options from the list state each time the dialog opens
    effect(() => {
      if (this.visible()) {
        untracked(() => this.reset());
      }
    });
  }

  protected get filterCount(): number {
    const f = this.filters();
    // The period has its own fields in the dialog
    return activeFilterCount({...f, from: undefined, to: undefined});
  }

  private reset(): void {
    this.options = defaultExportOptions(this.translateService.getCurrentLang(), this.filters());
    this.fromDate = fromIsoDay(this.options.from);
    this.toDate = fromIsoDay(this.options.to);
  }

  protected excelFr(): void {
    this.options = withExcelFr(this.options);
  }

  protected selectPreset(preset: ExportOptions['preset']): void {
    this.options = {...this.options, preset, columns: [...EXPORT_PRESET_COLUMNS[preset]]};
  }

  protected toggleColumn(column: ExportColumn, checked: boolean): void {
    const selected = new Set(checked ? [...this.options.columns, column] : this.options.columns.filter(c => c !== column));
    // Keep the canonical order
    this.options = {...this.options, columns: [...this.columns, ...this.extraColumns].filter(c => selected.has(c))};
  }

  protected isChecked(column: ExportColumn): boolean {
    return this.options.columns.includes(column);
  }

  protected close(): void {
    this.visible.set(false);
  }

  protected submit(): void {
    const options: ExportOptions = {
      ...this.options,
      from: this.fromDate ? toIsoDay(this.fromDate) : undefined,
      to: this.toDate ? toIsoDay(this.toDate) : undefined,
    };
    const a = exportArgs(options, this.filters(), this.translateService.getCurrentLang() ?? undefined);
    this.exporting.set(true);
    this.transactionsService.exportTransactions(
      a.format, a.preset, a.columns, a.delimiter, a.decimalSeparator, a.header, a.accountId, a.brokerId, a.assetId, a.type, a.source,
      a.currency, a.minAmount, a.maxAmount, a.minQuantity, a.maxQuantity, a.syncRunId, a.importId, a.from, a.to, a.search, a.lang, a.sort,
      'response', false, {httpHeaderAccept: EXPORT_MIME_TYPES[a.format] as never},
    ).pipe(finalize(() => this.exporting.set(false))).subscribe({
      next: (response: HttpResponse<Blob>) => {
        if (response.headers.get('X-Export-Truncated') === 'true') {
          this.notificationService.showToastWarn('transactions.export.truncated');
        }
        if (response.body) {
          this.downloadBlob(response.body, exportFilename(response.headers.get('Content-Disposition'), a.format));
        }
        this.close();
      },
      error: (error) => handleErrors(error, this.notificationService),
    });
  }

  private downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = filename;
    this.document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
}
