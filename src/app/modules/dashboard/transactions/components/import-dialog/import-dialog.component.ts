import {Component, inject, model, output, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {DOCUMENT} from '@angular/common';
import {HttpResponse} from '@angular/common/http';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {finalize} from 'rxjs';
import {Button} from 'primeng/button';
import {Checkbox} from 'primeng/checkbox';
import {Dialog} from 'primeng/dialog';
import {PrimeTemplate} from 'primeng/api';
import {TableModule} from 'primeng/table';
import {Tag} from 'primeng/tag';
import {HandlersImportResult, TransactionsService} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {handleErrors, ResponseError} from '@shared/utils/errors';

type Format = 'csv' | 'xlsx';
const MIME = {
  csv: 'text/csv',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
} as const;
export const IMPORT_MAX_BYTES = 5 * 1024 * 1024;

/** Import of transactions: pick a file, preview it (dry run, nothing is created), then confirm. */
@Component({
  selector: 'app-transactions-import-dialog',
  imports: [FormsModule, TranslatePipe, Button, Checkbox, Dialog, PrimeTemplate, TableModule, Tag],
  template: `
    <p-dialog [modal]="true" [visible]="visible()" (visibleChange)="visible.set($event)" [draggable]="false"
              [style]="{width: '60rem', maxWidth: '95vw'}" [header]="'transactions.import.title' | translate"
              (onHide)="reset()">
      <div class="flex flex-col gap-4">
        <p class="text-sm text-surface-500 dark:text-surface-400 m-0">{{ 'transactions.import.description' | translate }}</p>

        <div class="flex flex-wrap items-center gap-3">
          <input type="file" accept=".csv,.xlsx" class="text-sm" (change)="onFile($event)"
                 [attr.aria-label]="'transactions.import.choose-file' | translate"/>
          <span class="text-xs text-surface-500">{{ 'transactions.import.file-hint' | translate }}</span>
        </div>

        <div class="flex flex-wrap items-center gap-2 text-sm">
          <span class="text-surface-500">{{ 'transactions.import.template' | translate }}</span>
          <p-button size="small" severity="secondary" [text]="true" icon="pi pi-file" label="CSV" (onClick)="template('csv')"/>
          <p-button size="small" severity="secondary" [text]="true" icon="pi pi-file-excel" label="XLSX" (onClick)="template('xlsx')"/>
        </div>

        @if (file()) {
          <div class="flex items-center gap-2">
            <p-checkbox inputId="import-skip-duplicates" [binary]="true" [ngModel]="skipDuplicates()"
                        (ngModelChange)="skipDuplicates.set($event); preview()"/>
            <label for="import-skip-duplicates" class="text-sm">{{ 'transactions.import.skip-duplicates' | translate }}</label>
          </div>
        }

        @if (error()) {
          <p class="text-sm text-red-500 m-0" role="alert">{{ error() | translate }}</p>
        }

        @if (result(); as r) {
          @if (r.mapping?.missing?.length) {
            <p class="text-sm text-red-500 m-0" role="alert">
              {{ 'transactions.import.missing' | translate: {fields: missingFields(r)} }}
            </p>
          } @else {
            <div class="flex flex-wrap gap-2">
              <p-tag severity="secondary" [value]="('transactions.import.summary.total' | translate) + ': ' + r.total_rows"/>
              <p-tag severity="success" [value]="('transactions.import.summary.valid' | translate) + ': ' + r.valid_rows"/>
              <p-tag severity="warn" [value]="('transactions.import.summary.duplicates' | translate) + ': ' + r.duplicates"/>
              <p-tag severity="danger" [value]="('transactions.import.summary.errors' | translate) + ': ' + r.error_rows"/>
            </div>

            @if (r.new_brokers?.length) {
              <p class="text-sm m-0"><strong>{{ 'transactions.import.new-brokers' | translate }}</strong> {{ r.new_brokers!.join(', ') }}</p>
            }
            @if (r.new_assets?.length) {
              <p class="text-sm m-0"><strong>{{ 'transactions.import.new-assets' | translate }}</strong> {{ r.new_assets!.join(', ') }}</p>
            }

            <details class="text-sm">
              <summary class="cursor-pointer">{{ 'transactions.import.mapping' | translate }}</summary>
              <ul class="m-0 mt-2 pl-5">
                @for (c of r.mapping?.columns ?? []; track $index) {
                  <li>
                    <span class="font-mono">{{ c.header }}</span> →
                    @if (c.field) { <span>{{ 'transactions.import.fields.' + c.field | translate }}</span> }
                    @else { <span class="text-surface-400">{{ 'transactions.import.unmapped' | translate }}</span> }
                  </li>
                }
              </ul>
            </details>

            <div class="rounded-xl border border-surface-200 dark:border-surface-800 overflow-hidden">
              <p-table [value]="r.rows ?? []" [paginator]="(r.rows?.length ?? 0) > 10" [rows]="10"
                       [tableStyle]="{'min-width': '48rem'}">
                <ng-template pTemplate="header">
                  <tr>
                    <th>#</th>
                    <th>{{ 'transactions.import.fields.date' | translate }}</th>
                    <th>{{ 'transactions.import.fields.type' | translate }}</th>
                    <th>{{ 'transactions.import.fields.broker' | translate }}</th>
                    <th>{{ 'transactions.import.fields.asset_symbol' | translate }}</th>
                    <th class="text-right">{{ 'transactions.import.fields.quantity' | translate }}</th>
                    <th class="text-right">{{ 'transactions.import.fields.price' | translate }}</th>
                    <th>{{ 'transactions.import.status.label' | translate }}</th>
                  </tr>
                </ng-template>
                <ng-template pTemplate="body" let-row>
                  <tr>
                    <td class="text-surface-500">{{ row.line }}</td>
                    <td>{{ row.date }}</td>
                    <td>{{ row.type }}</td>
                    <td>{{ row.broker }}</td>
                    <td>{{ row.asset_symbol }}</td>
                    <td class="text-right tabular-nums">{{ row.quantity }}</td>
                    <td class="text-right tabular-nums">{{ row.price }} {{ row.currency }}</td>
                    <td>
                      @if (row.errors?.length) {
                        <div class="flex flex-col gap-0.5">
                          @for (e of row.errors; track $index) {
                            <span class="text-xs text-red-500">{{ errorLabel(e.code, e.field) }}</span>
                          }
                        </div>
                      } @else if (row.duplicate) {
                        <p-tag severity="warn" [value]="'transactions.import.status.duplicate' | translate"/>
                      } @else if (row.created) {
                        <p-tag severity="success" [value]="'transactions.import.status.created' | translate"/>
                      } @else {
                        <p-tag severity="success" [value]="'transactions.import.status.ok' | translate"/>
                      }
                    </td>
                  </tr>
                </ng-template>
              </p-table>
            </div>
          }
        }
      </div>

      <ng-template pTemplate="footer">
        <p-button severity="secondary" [text]="true" [label]="'actions.cancel' | translate" (onClick)="visible.set(false)"/>
        <p-button icon="pi pi-upload" [loading]="busy()" [disabled]="!canConfirm()"
                  [label]="'transactions.import.confirm' | translate" (onClick)="confirm()"/>
      </ng-template>
    </p-dialog>
  `,
})
export class ImportDialogComponent {
  private readonly api = inject(TransactionsService);
  private readonly notification = inject(NotificationService);
  private readonly translate = inject(TranslateService);
  private readonly document = inject(DOCUMENT);

  readonly visible = model(false);
  readonly imported = output<number>();

  protected readonly file = signal<File | null>(null);
  protected readonly skipDuplicates = signal(true);
  protected readonly result = signal<HandlersImportResult | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected reset(): void {
    this.file.set(null);
    this.result.set(null);
    this.error.set(null);
    this.skipDuplicates.set(true);
  }

  protected onFile(event: Event): void {
    const selected = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.result.set(null);
    this.error.set(null);
    this.file.set(selected);
    if (!selected) return;
    if (selected.size > IMPORT_MAX_BYTES) {
      this.error.set('transactions.import.errors.file-too-large');
      this.file.set(null);
      return;
    }
    this.preview();
  }

  protected preview(): void {
    const file = this.file();
    if (!file) return;
    this.busy.set(true);
    this.error.set(null);
    this.api.importTransactions(file, true, this.skipDuplicates()).pipe(
      finalize(() => this.busy.set(false)),
    ).subscribe({
      next: (res) => this.result.set(res),
      error: (e: ResponseError) => this.fail(e),
    });
  }

  protected canConfirm(): boolean {
    const r = this.result();
    return !!r && !this.busy() && !r.mapping?.missing?.length && (r.valid_rows ?? 0) > 0;
  }

  protected confirm(): void {
    const file = this.file();
    if (!file || !this.canConfirm()) return;
    this.busy.set(true);
    this.api.importTransactions(file, false, this.skipDuplicates()).pipe(
      finalize(() => this.busy.set(false)),
    ).subscribe({
      next: (res) => {
        this.notification.showToastSuccess('transactions.import.success', {count: res.created ?? 0});
        this.imported.emit(res.created ?? 0);
        this.visible.set(false);
      },
      error: (e: ResponseError) => this.fail(e),
    });
  }

  protected template(format: Format): void {
    this.api.getTransactionImportTemplate(format, this.translate.getCurrentLang() ?? undefined, 'response', false,
      {httpHeaderAccept: MIME[format]}).subscribe({
      next: (response: HttpResponse<Blob>) => {
        if (!response.body) return;
        const url = URL.createObjectURL(response.body);
        const link = this.document.createElement('a');
        link.href = url;
        link.download = `transactions-import-template.${format}`;
        this.document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      },
      error: (e: ResponseError) => handleErrors(e, this.notification),
    });
  }

  protected missingFields(r: HandlersImportResult): string {
    return (r.mapping?.missing ?? []).map((f) => this.translate.instant('transactions.import.fields.' + f)).join(', ');
  }

  /** Translated message of a row error (the raw code when it has no translation). */
  protected errorLabel(code: string | undefined, field: string | undefined): string {
    const key = 'transactions.import.errors.' + code;
    const label = this.translate.instant(key);
    const message = label === key ? (code ?? '') : label;
    return field ? `${this.translate.instant('transactions.import.fields.' + field)}: ${message}` : message;
  }

  private fail(e: ResponseError): void {
    const code = e.error?.message;
    const key = 'transactions.import.errors.' + code;
    if (code && this.translate.instant(key) !== key) {
      this.error.set(key);
      return;
    }
    handleErrors(e, this.notification);
  }
}
