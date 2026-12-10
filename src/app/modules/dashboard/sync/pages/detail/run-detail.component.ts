import {BackLinkDirective} from "@shared/directives/back-link.directive";
import {Component, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {finalize} from 'rxjs';
import {TranslatePipe} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {Skeleton} from 'primeng/skeleton';
import {TableModule} from 'primeng/table';
import {ModelsSyncRunDetail, ModelsTransaction, SyncService} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {handleErrors} from '@shared/utils/errors';
import {UtcDatePipe} from '@shared/pipes/utc-date.pipe';
import {DecimalAmountPipe} from '@shared/pipes/decimal-amount.pipe';
import {EntityAvatarComponent} from '@shared/components/entity-avatar/entity-avatar.component';
import {transactionTypeLabel, transactionTypeSeverity} from '@shared/utils/transaction-types';
import {syncErrorKey} from '@modules/dashboard/accounts/sync.utils';
import {SyncStatusTagComponent} from '../../components/sync-status-tag.component';
import {formatDuration} from '../../utils/sync-runs';

import {TransactionTypeComponent} from "@shared/components/transaction-type/transaction-type.component";
/** Detail of a sync run: timings, counters, error, created transactions. */
@Component({
  selector: 'app-sync-run-detail',
  imports: [TransactionTypeComponent, BackLinkDirective, RouterLink, TranslatePipe, Button, Skeleton, TableModule, UtcDatePipe, DecimalAmountPipe, EntityAvatarComponent, SyncStatusTagComponent],
  templateUrl: './run-detail.component.html',
})
export class SyncRunDetailComponent implements OnInit {
  private readonly syncService = inject(SyncService);
  private readonly notificationService = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly run = signal<ModelsSyncRunDetail | undefined>(undefined);
  protected readonly duration = formatDuration;
  protected readonly errorKey = syncErrorKey;
  protected readonly typeLabel = transactionTypeLabel;
  protected readonly typeSeverity = transactionTypeSeverity;
  private id = '';

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      this.id = params.get('id') ?? '';
      this.load();
    });
  }

  protected load(): void {
    this.loading.set(true);
    this.failed.set(false);
    this.syncService.getSyncRunDetail(this.id).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: run => this.run.set(run),
      error: error => {
        this.failed.set(true);
        handleErrors(error, this.notificationService);
      },
    });
  }

  /** Waiting time in the queue (created -> started), in ms. */
  protected queueMs(run: ModelsSyncRunDetail): number | undefined {
    if (!run.created_at || !run.started_at) return undefined;
    const ms = new Date(run.started_at).getTime() - new Date(run.created_at).getTime();
    return ms >= 0 ? ms : undefined;
  }

  protected openTransaction(t: ModelsTransaction): void {
    this.router.navigate(['/dashboard/transactions', t.id]);
  }
}
