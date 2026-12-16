import {Component, computed, DOCUMENT, inject, input, model, signal, effect, untracked} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {HttpResponse} from '@angular/common/http';
import {finalize, forkJoin, Observable} from 'rxjs';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {Dialog} from 'primeng/dialog';
import {Button} from 'primeng/button';
import {SelectButton} from 'primeng/selectbutton';
import {Checkbox} from 'primeng/checkbox';
import {DatePicker} from 'primeng/datepicker';
import {ToggleSwitch} from 'primeng/toggleswitch';
import {ExportService, TransactionsService} from '@core/api';
import {ExportSelectionTreeComponent} from '@shared/components/export-selection-tree/export-selection-tree.component';
import {ExportSelection} from '@shared/components/export-selection-tree/export-selection';
import {NotificationService} from '@shared/services/notification.service';
import {handleErrors} from '@shared/utils/errors';
import {fromIsoDay, toIsoDay} from '@shared/utils/date';
import {defaultFilters, TransactionFilters} from '../../utils/transaction-filters';
import {
  defaultExportOptions,
  EXPORT_DELIMITERS,
  EXPORT_FORMATS,
  EXPORT_KINDS,
  EXPORT_MIME_TYPES,
  exportArgs,
  exportFilename,
  ExportArgs,
  ExportContent,
  ExportKind,
  ExportOptions,
  ExportPreset,
  CSV_STYLES,
  CsvStyle,
  csvStyleOf,
} from '../../utils/transaction-export';

interface ContentColumns {
  columnsMode: 'preset' | 'custom';
  preset: ExportPreset;
  columns: string[];
}

function fullColumns(content: ExportContent): ContentColumns {
  return {columnsMode: 'preset', preset: 'full', columns: [...EXPORT_KINDS[content].presets.full ?? []]};
}

/**
 * Export dialog: format, columns (preset or picker), CSV flavor.
 * Transactions: period and list filters. Brokers / accounts / assets: a selection tree pre-checked with the given ids, then
 * the positions or the transactions of the selection.
 */
@Component({
  selector: 'app-transaction-export-dialog',
  imports: [FormsModule, RouterLink, TranslatePipe, Dialog, Button, SelectButton, Checkbox, DatePicker, ToggleSwitch, ExportSelectionTreeComponent],
  templateUrl: './export-dialog.component.html',
})
export class TransactionExportDialogComponent {
  private readonly transactionsService = inject(TransactionsService);
  private readonly exportService = inject(ExportService);
  private readonly notificationService = inject(NotificationService);
  private readonly translateService = inject(TranslateService);
  private readonly document = inject(DOCUMENT);

  readonly visible = model(false);
  readonly kind = input<ExportKind>('transactions');
  /** Brokers / accounts / assets to export (empty: all). */
  readonly ids = input<string[]>([]);
  readonly filters = input<TransactionFilters>(defaultFilters());
  /** Active list filters (period aside), by filter: shown so the user knows what "filtered" means. */
  readonly filterGroups = input<{title: string; values: string[]}[]>([]);

  protected readonly exporting = signal(false);
  protected options: ExportOptions = defaultExportOptions('en');
  protected fromDate: Date | null = null;
  protected toDate: Date | null = null;

  /** Brokers / accounts / assets: the tree selection; its positions are exported, its transactions on request. */
  protected selection: ExportSelection | null = null;
  protected withTransactions = false;
  /** Columns of each content (preset or picked). */
  protected cols: Record<ExportContent, ContentColumns> = {positions: fullColumns('positions'), transactions: fullColumns('transactions')};
  /** CSV: the custom card is picked (delimiter / decimal separator / header shown). */
  protected customCsv = false;
  protected readonly csvSamples: Record<CsvStyle, string> = {international: '2024-05-02,12.5,1234.56', european: '2024-05-02;12,5;1234,56'};
  protected readonly kinds = EXPORT_KINDS;
  /** Tree pre-check: the list's selected rows, at the list's level. */
  protected readonly initial = computed(() => ({[`${this.kind().slice(0, -1)}Ids`]: this.ids()}));

  protected readonly formats = EXPORT_FORMATS.map(value => ({value, label: value.toUpperCase()}));
  protected readonly delimiters = EXPORT_DELIMITERS;
  protected readonly csvStyles = Object.keys(CSV_STYLES) as CsvStyle[];

  constructor() {
    // Reset the options from the list state each time the dialog opens
    effect(() => {
      if (this.visible()) {
        untracked(() => this.reset());
      }
    });
  }

  /** Column sections shown: the transactions list has its own; the tree, positions then the transactions add-on. */
  protected get sections(): ExportContent[] {
    return this.kind() === 'transactions' ? ['transactions'] : ['positions', 'transactions'];
  }

  /** Contents exported: the transactions list exports transactions; the tree, its positions and maybe its transactions. */
  protected get active(): ExportContent[] {
    if (this.kind() === 'transactions') {
      return ['transactions'];
    }
    return this.withTransactions ? ['positions', 'transactions'] : ['positions'];
  }

  protected get hasSelection(): boolean {
    return this.active.length > 0 &&
      (this.kind() === 'transactions' || (!!this.selection && (this.selection.all || this.selection.accountIds.length > 0)));
  }

  protected presets(content: ExportContent): ExportPreset[] {
    return Object.keys(EXPORT_KINDS[content].presets) as ExportPreset[];
  }

  /** Translation key of a text about a content (transactions.export.* or export.positions.*). */
  protected key(content: ExportContent, path: string): string {
    return content === 'transactions' ? `transactions.export.${path}` : `export.positions.${path}`;
  }

  private reset(): void {
    this.options = defaultExportOptions(this.translateService.getCurrentLang(), this.filters());
    this.fromDate = fromIsoDay(this.options.from);
    this.toDate = fromIsoDay(this.options.to);
    this.withTransactions = false;
    this.cols = {positions: fullColumns('positions'), transactions: fullColumns('transactions')};
    this.customCsv = false;
    if (this.kind() !== 'transactions') {
      // the tree replaces the list filters; the period stays open
      this.options = {...this.options, useFilters: false};
      this.fromDate = this.toDate = null;
    }
  }

  protected get csvStyle(): CsvStyle | undefined {
    return csvStyleOf(this.options);
  }

  protected setCsvStyle(style: CsvStyle): void {
    this.options = {...this.options, ...CSV_STYLES[style]};
    this.customCsv = false;
  }

  protected selectPreset(content: ExportContent, preset: ExportPreset): void {
    this.cols = {...this.cols, [content]: {...this.cols[content], preset, columns: [...EXPORT_KINDS[content].presets[preset] ?? []]}};
  }

  protected setCustom(content: ExportContent, custom: boolean): void {
    this.cols = {...this.cols, [content]: {...this.cols[content], columnsMode: custom ? 'custom' : 'preset'}};
  }

  protected toggleColumn(content: ExportContent, column: string, checked: boolean): void {
    const current = this.cols[content].columns;
    const selected = new Set(checked ? [...current, column] : current.filter(c => c !== column));
    const config = EXPORT_KINDS[content];
    // Keep the canonical order
    this.cols = {...this.cols, [content]: {...this.cols[content], columns: [...config.columns, ...config.extraColumns].filter(c => selected.has(c))}};
  }

  protected readonly transactionsRoute = '/dashboard/transactions';

  protected close(): void {
    this.visible.set(false);
  }

  protected submit(): void {
    const options: ExportOptions = {
      ...this.options,
      from: this.fromDate ? toIsoDay(this.fromDate) : undefined,
      to: this.toDate ? toIsoDay(this.toDate) : undefined,
    };
    const lang = this.translateService.getCurrentLang() ?? undefined;
    // tree selection (all: no filter)
    const sel = this.kind() === 'transactions' || this.selection?.all ? null : this.selection;
    const args = (content: ExportContent) => exportArgs({...options, ...this.cols[content]}, this.filters(), lang);
    const accept = (a: ExportArgs) => ({httpHeaderAccept: EXPORT_MIME_TYPES[a.format] as never});
    const accountIds = (a: ExportArgs) => sel ? sel.accountIds : a.accountId;
    const assetIds = (a: ExportArgs) => sel ? sel.assetIds : a.assetId;
    const transactions = (a: ExportArgs): Observable<HttpResponse<Blob>> => this.transactionsService.exportTransactions(
      a.format, a.preset, a.columns, a.delimiter, a.decimalSeparator, a.header, accountIds(a), sel ? undefined : a.brokerId, assetIds(a),
      a.type, a.source, a.currency, a.minAmount, a.maxAmount, a.minQuantity, a.maxQuantity, a.syncRunId, a.importId, a.from, a.to,
      a.search, a.lang, a.sort, 'response', false, accept(a));
    const requests: Observable<HttpResponse<Blob>>[] = [];
    if (this.kind() === 'transactions') {
      requests.push(transactions(args('transactions')));
    } else {
      const p = args('positions');
      // XLSX / JSON hold both tables in one file; a CSV holds one table: the transactions come as a second file
      const together = this.withTransactions && options.format !== 'csv';
      const t = args('transactions');
      requests.push(this.exportService.exportPositions(p.format, accountIds(p), undefined, assetIds(p), undefined, p.preset as never,
        p.columns, p.delimiter, p.decimalSeparator, p.header, p.lang, together || undefined, together ? t.preset as never : undefined,
        together ? t.columns : undefined, together ? t.from : undefined, together ? t.to : undefined, 'response', false, accept(p)));
      if (this.withTransactions && !together) {
        requests.push(transactions(t));
      }
    }
    this.exporting.set(true);
    // one file per content
    forkJoin(requests).pipe(finalize(() => this.exporting.set(false))).subscribe({
      next: responses => {
        responses.forEach((response, i) => {
          if (response.headers.get('X-Export-Truncated') === 'true') {
            this.notificationService.showToastWarn('transactions.export.truncated');
          }
          if (response.body) {
            this.downloadBlob(response.body, exportFilename(response.headers.get('Content-Disposition'), options.format, undefined, this.active[i] ?? 'positions'));
          }
        });
        this.close();
      },
      error: (error) => handleErrors(error, this.notificationService),
    });
  }

  private downloadBlob(body: unknown, filename: string): void {
    // JSON responses are parsed by the HTTP client: serialize them back
    const blob = body instanceof Blob ? body : new Blob([JSON.stringify(body, null, 2)], {type: 'application/json'});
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
