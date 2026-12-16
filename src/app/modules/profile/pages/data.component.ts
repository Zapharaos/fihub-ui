import {exportFilename} from '@modules/dashboard/transactions/utils/transaction-export';
import {Component, DOCUMENT, inject, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {NgTemplateOutlet} from '@angular/common';
import {HttpResponse} from '@angular/common/http';
import {finalize} from 'rxjs';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {ExportService, HandlersProfileExport, HandlersProfileImportResult, ImportService} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {ExportSelectionTreeComponent} from '@shared/components/export-selection-tree/export-selection-tree.component';
import {ExportSelection, PROFILE_LEVELS} from '@shared/components/export-selection-tree/export-selection';
import {UtcDatePipe} from '@shared/pipes/utc-date.pipe';
import {handleErrors} from '@shared/utils/errors';

export const PROFILE_SECTIONS = PROFILE_LEVELS.map(l => l.key);

const CARD = 'rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900/40 p-6 sm:p-8 flex flex-col gap-5';

/** Profile data: back up brokers / accounts / assets / transactions as a JSON bundle, import such a bundle. */
@Component({
  selector: 'app-profile-data',
  imports: [FormsModule, NgTemplateOutlet, TranslatePipe, Button, ExportSelectionTreeComponent, UtcDatePipe],
  template: `
    <ng-template #levelChips let-selected="selected" let-counts="counts" let-toggle="toggle">
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
        @for (level of levels; track level.key) {
          <button type="button" (click)="toggle(level.key)" [attr.aria-pressed]="selected.includes(level.key)"
                  class="rounded-lg border p-3 flex items-center gap-2.5 text-left transition-colors"
                  [class]="selected.includes(level.key) ? 'border-primary-500 bg-primary-500/5' : 'border-surface-200 dark:border-surface-700 hover:border-surface-400 opacity-70'">
            <span class="w-8 h-8 shrink-0 rounded-lg inline-flex items-center justify-center"
                  [class]="selected.includes(level.key) ? 'bg-primary-500 text-white' : 'bg-surface-100 dark:bg-surface-800 text-surface-500'">
              <i [class]="'pi ' + level.icon"></i>
            </span>
            <span class="flex flex-col min-w-0">
              <span class="text-sm font-medium">{{ 'profile.data.sections.' + level.key | translate }}</span>
              @if (counts) { <span class="text-xs text-surface-500">{{ counts[level.key]?.length ?? 0 }}</span> }
            </span>
          </button>
        }
      </div>
    </ng-template>

    <div class="flex flex-col gap-6">
      <p class="text-sm text-surface-500 dark:text-surface-400 m-0 flex items-start gap-2">
        <i class="pi pi-database mt-0.5"></i><span>{{ 'profile.data.intro' | translate }}</span>
      </p>

      <!-- Export -->
      <section [class]="card">
        <div class="flex items-start gap-3">
          <i class="pi pi-download text-primary-500 !text-lg mt-0.5"></i>
          <div class="flex flex-col gap-0.5">
            <h2 class="text-base font-semibold m-0">{{ 'profile.data.export.title' | translate }}</h2>
            <p class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'profile.data.export.description' | translate }}</p>
          </div>
        </div>

        <div class="flex flex-col gap-2">
          <span class="text-xs font-medium uppercase tracking-wide text-surface-500">{{ 'export.what' | translate }}</span>
          <app-export-selection-tree (selectionChange)="selection = $event" />
        </div>

        <div class="flex flex-col gap-2">
          <span class="text-xs font-medium uppercase tracking-wide text-surface-500">{{ 'export.levels' | translate }}</span>
          <ng-container *ngTemplateOutlet="levelChips; context: {selected: exportSections, toggle: toggleExport}" />
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span class="text-xs text-surface-500 flex items-center gap-1.5"><i class="pi pi-image"></i>{{ 'profile.data.images-note' | translate }}</span>
          <p-button icon="pi pi-download" [label]="'transactions.export.download' | translate" [loading]="exporting()"
                    [disabled]="!exportSections.length || !selection || (!selection.all && !selection.brokerIds.length)" (onClick)="export()" />
        </div>
      </section>

      <!-- Import -->
      <section [class]="card">
        <div class="flex items-start gap-3">
          <i class="pi pi-upload text-primary-500 !text-lg mt-0.5"></i>
          <div class="flex flex-col gap-0.5">
            <h2 class="text-base font-semibold m-0">{{ 'profile.data.import.title' | translate }}</h2>
            <p class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'profile.data.import.description' | translate }}</p>
          </div>
        </div>
        <label class="flex flex-col items-center justify-center gap-2 p-8 border-2 border-dashed rounded-xl cursor-pointer text-center transition-colors border-surface-300 dark:border-surface-700 text-surface-600 dark:text-surface-300 hover:border-primary-400 hover:bg-primary-500/5 focus-within:border-primary-500"
               [class.!border-primary-500]="dragOver" [class.bg-primary-500/5]="dragOver"
               (dragover)="$event.preventDefault(); dragOver = true" (dragleave)="dragOver = false"
               (drop)="$event.preventDefault(); dragOver = false; readFile($event.dataTransfer?.files?.[0])">
          <i class="pi !text-3xl text-primary-500" [class]="fileName ? 'pi-file-check' : 'pi-cloud-upload'"></i>
          @if (fileName) {
            <span class="font-medium">{{ fileName }}</span>
            <small class="text-surface-500">{{ 'profile.data.import.change' | translate }}</small>
          } @else {
            <span>{{ 'profile.data.import.dropzone' | translate }}</span>
            <small class="text-surface-500">{{ 'profile.data.import.file' | translate }}</small>
          }
          <input type="file" class="sr-only" accept=".json,application/json" (change)="onFile($event)"
                 [attr.aria-label]="'profile.data.import.file' | translate" />
        </label>

        @if (bundle) {
          <div class="flex flex-col gap-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-medium uppercase tracking-wide text-surface-500">{{ 'profile.data.import.preview' | translate }}</span>
              @if (bundle.exported_at) {
                <span class="text-xs text-surface-500"><i class="pi pi-calendar text-[10px] mr-1"></i>{{ 'profile.data.import.exported-at' | translate: {date: (bundle.exported_at | utcDate: {dateStyle: 'medium', timeStyle: 'short'})} }}</span>
              }
            </div>
            <ng-container *ngTemplateOutlet="levelChips; context: {selected: importSections, counts: bundle, toggle: toggleImport}" />
          </div>
          <div class="flex justify-end">
            <p-button icon="pi pi-upload" [label]="'profile.data.import.button' | translate" [loading]="importing()"
                      [disabled]="!importSections.length" (onClick)="import()" />
          </div>
        }

        @if (result(); as r) {
          <div class="rounded-lg border border-surface-200 dark:border-surface-700 p-4 flex flex-col gap-3 text-sm">
            <span class="font-medium flex items-center gap-2"><i class="pi pi-check-circle text-green-500"></i>{{ 'profile.data.import.result' | translate }}</span>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              @for (tile of tiles(r); track tile.key) {
                <div class="rounded-lg bg-surface-50 dark:bg-surface-800/60 p-3 flex flex-col gap-1">
                  <span class="text-xs text-surface-500 flex items-center gap-1.5"><i [class]="'pi ' + tile.icon"></i>{{ 'profile.data.sections.' + tile.key | translate }}</span>
                  <span class="text-lg font-semibold">{{ tile.created }}</span>
                  <span class="text-xs text-surface-500">{{ 'profile.data.import.' + tile.secondLabel | translate: {count: tile.second} }}</span>
                </div>
              }
            </div>
            @if (r.errors?.length) {
              <details class="rounded-lg border border-red-200 dark:border-red-900 p-3" [open]="r.errors!.length <= 5">
                <summary class="cursor-pointer font-medium text-red-600 dark:text-red-400">
                  <i class="pi pi-exclamation-triangle mr-1"></i>{{ 'profile.data.import.errors' | translate: {count: r.errors!.length} }}
                </summary>
                <ul class="m-0 mt-2 pl-5 text-red-600 dark:text-red-400 max-h-60 overflow-y-auto">
                  @for (error of r.errors; track $index) { <li>{{ error }}</li> }
                </ul>
              </details>
            }
          </div>
        }
      </section>
    </div>
  `,
})
export class DataComponent {
  private readonly exportService = inject(ExportService);
  private readonly importService = inject(ImportService);
  private readonly notificationService = inject(NotificationService);
  private readonly translateService = inject(TranslateService);
  private readonly document = inject(DOCUMENT);

  protected readonly card = CARD;
  protected readonly levels = PROFILE_LEVELS;
  protected readonly exporting = signal(false);
  protected readonly importing = signal(false);
  protected readonly result = signal<HandlersProfileImportResult | null>(null);
  protected exportSections = [...PROFILE_SECTIONS];
  protected importSections = [...PROFILE_SECTIONS];
  protected selection: ExportSelection | null = null;
  protected bundle: HandlersProfileExport | null = null;

  protected readonly toggleExport = (key: string) => this.exportSections = toggled(this.exportSections, key);
  protected readonly toggleImport = (key: string) => this.importSections = toggled(this.importSections, key);

  protected tiles(r: HandlersProfileImportResult) {
    return [
      {key: 'brokers', icon: 'pi-building', created: r.brokers_added ?? 0, secondLabel: 'added', second: r.brokers_added ?? 0},
      {key: 'accounts', icon: 'pi-wallet', created: r.accounts_created ?? 0, secondLabel: 'reused', second: r.accounts_existing ?? 0},
      {key: 'assets', icon: 'pi-chart-line', created: r.assets_created ?? 0, secondLabel: 'reused', second: r.assets_existing ?? 0},
      {key: 'transactions', icon: 'pi-arrow-right-arrow-left', created: r.transactions_created ?? 0, secondLabel: 'skipped', second: r.transactions_skipped ?? 0},
    ];
  }

  protected export(): void {
    const sel = this.selection;
    const filter = (ids: string[] | undefined) => sel?.all ? undefined : ids;
    this.exporting.set(true);
    this.exportService.exportProfile(this.exportSections, filter(sel?.brokerIds), filter(sel?.accountIds), filter(sel?.assetIds),
      'response', false, {httpHeaderAccept: 'application/json'})
      .pipe(finalize(() => this.exporting.set(false)))
      .subscribe({
        next: (response: HttpResponse<unknown>) => {
          // JSON is parsed by the HTTP client: serialize it back
          const body = response.body instanceof Blob ? response.body
            : new Blob([JSON.stringify(response.body, null, 2)], {type: 'application/json'});
          const url = URL.createObjectURL(body);
          const link = this.document.createElement('a');
          link.href = url;
          link.download = exportFilename(response.headers.get('Content-Disposition'), 'json', undefined, 'backup');
          link.click();
          URL.revokeObjectURL(url);
        },
        error: error => handleErrors(error, this.notificationService),
      });
  }

  protected dragOver = false;
  protected fileName = '';

  protected onFile(event: Event): void {
    this.readFile((event.target as HTMLInputElement).files?.[0]);
  }

  protected readFile(file: File | undefined): void {
    this.bundle = null;
    this.fileName = file?.name ?? '';
    this.result.set(null);
    if (!file) {
      return;
    }
    file.text().then(text => {
      try {
        this.bundle = JSON.parse(text);
        this.importSections = PROFILE_SECTIONS.filter(k => (this.bundle as Record<string, unknown[] | undefined>)[k]?.length);
      } catch {
        this.fileName = '';
        this.notificationService.showToastError('profile.data.import.invalid-file');
      }
    });
  }

  protected import(): void {
    if (!this.bundle) {
      return;
    }
    this.importing.set(true);
    this.importService.importProfile(this.bundle, this.importSections)
      .pipe(finalize(() => this.importing.set(false)))
      .subscribe({
        next: result => this.result.set(result),
        error: error => handleErrors(error, this.notificationService),
      });
  }
}

function toggled(list: string[], key: string): string[] {
  return PROFILE_SECTIONS.filter(k => k === key ? !list.includes(k) : list.includes(k));
}
