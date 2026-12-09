import {Tooltip} from 'primeng/tooltip';
import {Component} from '@angular/core';
import {RouterLink} from "@angular/router";
import {HttpResponse} from "@angular/common/http";
import {TranslatePipe} from "@ngx-translate/core";
import {finalize} from "rxjs";
import {Button} from "primeng/button";
import {TableLazyLoadEvent, TableModule} from "primeng/table";
import {Skeleton} from "primeng/skeleton";
import {ImportsService, ModelsImportRecord, ModelsImportRecordPage} from "@core/api";
import {
  DashboardContentLayoutComponent
} from "@modules/dashboard/layouts/dashboard-content-layout/dashboard-content-layout.component";
import {NotificationService} from "@shared/services/notification.service";
import {ConfirmService} from "@shared/services/confirm.service";
import {handleErrors, ResponseError} from "@shared/utils/errors";
import {UtcDatePipe} from "@shared/pipes/utc-date.pipe";

export const IMPORTS_PAGE_SIZE = 20;
/** Number of transactions deleted by the cancellation (must be exposed by the backend CORS config to be readable cross-origin). */
export const DELETED_TRANSACTIONS_HEADER = 'X-Deleted-Transactions';

export function deletedTransactions(value: string | null | undefined): number | null {
  return value && /^\d+$/.test(value.trim()) ? Number(value.trim()) : null;
}

/** Imports history (paginated), with the cancellation of an import. */
@Component({
  selector: 'app-imports-history',
  imports: [DashboardContentLayoutComponent, TranslatePipe, RouterLink, Button, TableModule, Skeleton, UtcDatePipe, Tooltip],
  templateUrl: './history.component.html',
})
export class HistoryComponent {

  protected readonly pageSize = IMPORTS_PAGE_SIZE;

  loading = false;
  records: ModelsImportRecord[] = [];
  totalRecords = 0;
  page = 1;

  constructor(
    private importsService: ImportsService,
    private notificationService: NotificationService,
    private confirmService: ConfirmService,
  ) {}

  onLazyLoad(event: TableLazyLoadEvent) {
    const rows = event.rows ?? IMPORTS_PAGE_SIZE;
    this.load(Math.floor((event.first ?? 0) / rows) + 1);
  }

  load(page = this.page) {
    this.page = page;
    this.loading = true;
    this.importsService.listImports(page, IMPORTS_PAGE_SIZE).pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: (result: ModelsImportRecordPage) => {
        this.records = result.items ?? [];
        this.totalRecords = result.total ?? 0;
      },
      error: (error: ResponseError) => handleErrors(error, this.notificationService),
    });
  }

  onCancel(event: Event, record: ModelsImportRecord) {
    this.confirmService.showDeleteConfirmation({
      event,
      header: 'imports.history.cancel-header',
      message: 'imports.history.cancel-confirmation',
      messageParams: {count: record.imported ?? 0, filename: record.filename ?? ''},
      acceptLabel: 'imports.history.cancel',
      accept: () => this.cancel(record),
    });
  }

  cancel(record: ModelsImportRecord) {
    if (!record.id) {
      return;
    }
    this.loading = true;
    this.importsService.deleteImport(record.id, 'response').pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: (response: HttpResponse<unknown>) => {
        const deleted = deletedTransactions(response.headers?.get(DELETED_TRANSACTIONS_HEADER));
        if (deleted === null) {
          this.notificationService.showToastSuccess('imports.history.cancel-success', {filename: record.filename ?? ''});
        } else {
          this.notificationService.showToastSuccess('imports.history.cancel-success-count', {filename: record.filename ?? '', count: deleted});
        }
        // Stay on the same page unless it is now empty
        const page = this.records.length === 1 && this.page > 1 ? this.page - 1 : this.page;
        this.load(page);
      },
      error: (error: ResponseError) => handleErrors(error, this.notificationService),
    });
  }
}
