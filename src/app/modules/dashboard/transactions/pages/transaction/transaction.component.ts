import {utcIsoToTime} from "@shared/utils/date";
import {BackLinkDirective} from "@shared/directives/back-link.directive";
import {Component, OnInit, signal} from '@angular/core';
import {ActivatedRoute, Router, RouterLink} from "@angular/router";
import {finalize, switchMap, map} from "rxjs";
import {TranslatePipe} from "@ngx-translate/core";
import {Button} from "primeng/button";
import {Skeleton} from "primeng/skeleton";
import {Tooltip} from "primeng/tooltip";
import {ModelsTransactionDetail, ModelsTransactionEffect, TransactionsService} from "@core/api";
import {TransactionStore} from "@modules/dashboard/transactions/stores/transaction.service";
import {NotificationService} from "@shared/services/notification.service";
import {ConfirmService} from "@shared/services/confirm.service";
import {BrokerImageService, BrokerWithImage} from "@shared/services/broker-image.service";
import {handleErrors} from "@shared/utils/errors";
import {UtcDatePipe} from "@shared/pipes/utc-date.pipe";
import {DecimalAmountPipe} from "@shared/pipes/decimal-amount.pipe";
import {MoneyPipe} from "@shared/pipes/money.pipe";
import {DISPLAY_SIGNIFICANT_DIGITS} from "@shared/utils/decimal";
import {transactionTypeLabel, transactionTypeSeverity} from "@shared/utils/transaction-types";
import {signClass} from "@shared/utils/portfolio";
import {EntityAvatarComponent} from "@shared/components/entity-avatar/entity-avatar.component";
import {SyncStatusTagComponent} from "@modules/dashboard/sync/components/sync-status-tag.component";
import {SOURCE_ICONS} from "../list/list.component";

import {AssetNamePipe} from "@shared/pipes/asset-name.pipe";
import {TransactionTypeComponent} from "@shared/components/transaction-type/transaction-type.component";
/** Transaction detail: header, details, account / broker, origin (import / sync run), effect on the position, metadata. */
@Component({
  selector: 'app-transaction',
  imports: [TransactionTypeComponent, AssetNamePipe, BackLinkDirective, 
    RouterLink, TranslatePipe, Button, Skeleton, Tooltip, UtcDatePipe, DecimalAmountPipe, MoneyPipe,
    EntityAvatarComponent, SyncStatusTagComponent,
  ],
  templateUrl: './transaction.component.html',
})
export class TransactionComponent implements OnInit {

  /** Whether a transaction date has a time (not midnight). */
  protected hasTime(date: string | null | undefined): boolean {
    return !!utcIsoToTime(date);
  }

  protected readonly displayDigits = DISPLAY_SIGNIFICANT_DIGITS;
  protected readonly transactionTypeLabel = transactionTypeLabel;
  protected readonly transactionTypeSeverity = transactionTypeSeverity;
  protected readonly signClass = signClass;
  protected readonly sourceIcons = SOURCE_ICONS;

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly detail = signal<ModelsTransactionDetail | undefined>(undefined);
  protected readonly broker = signal<BrokerWithImage | undefined>(undefined);
  protected readonly deleting = signal(false);
  private id = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private brokerImageService: BrokerImageService,
    private transactionsService: TransactionsService,
    private transactionStore: TransactionStore,
    private notificationService: NotificationService,
    private confirmService: ConfirmService,
  ) {}

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      this.id = params.get('id') ?? '';
      // Instant header from the list, then the full detail
      const stored = this.transactionStore.transaction;
      if (stored?.id === this.id) {
        this.detail.set({transaction: stored as never});
        this.broker.set(stored.broker);
      } else {
        this.detail.set(undefined);
      }
      this.load();
    });
  }

  protected load(): void {
    this.loading.set(true);
    this.failed.set(false);
    this.transactionsService.getTransactionDetail(this.id).pipe(
      switchMap(detail => this.brokerImageService.getBrokerWithImage(detail.transaction?.broker).pipe(
        map(broker => ({detail, broker})),
      )),
      finalize(() => this.loading.set(false)),
    ).subscribe({
      next: ({detail, broker}) => {
        this.detail.set(detail);
        this.broker.set(broker);
      },
      error: (error) => {
        this.failed.set(true);
        handleErrors(error, this.notificationService);
      },
    });
  }

  protected get transaction() {
    return this.detail()?.transaction;
  }

  protected hasEffect(effect: ModelsTransactionEffect | undefined | null): boolean {
    return !!effect && !!(effect.quantity_before || effect.quantity_after || effect.realized_pnl);
  }

  /** Change between two decimal strings, for the before -> after arrows. */
  protected delta(before: string | undefined, after: string | undefined): string | undefined {
    const b = parseFloat(before ?? '');
    const a = parseFloat(after ?? '');
    if (!isFinite(a) || !isFinite(b)) {
      return undefined;
    }
    const d = a - b;
    return d === 0 ? undefined : String(Number(d.toPrecision(12)));
  }

  routeToUpdate() {
    const t = this.transaction;
    if (!t) return;
    this.transactionStore.transaction = {...t, broker: this.broker() ?? t.broker ?? {}} as never;
    this.router.navigate(['/dashboard/transactions', t.id, 'update']);
  }

  deleteTransaction(event: Event) {
    this.confirmService.showDeleteConfirmation({
      event,
      accept: () => {
        this.deleting.set(true);
        this.transactionsService.deleteTransaction(this.id).pipe(finalize(() => this.deleting.set(false))).subscribe({
          next: () => {
            this.transactionStore.transaction = undefined;
            // Replace the page of the deleted transaction, so that "back" does not return to it
            this.router.navigate(['/dashboard/transactions'], {replaceUrl: true}).then(() => {
              this.notificationService.showToastSuccess('transactions.messages.delete-success');
            });
          },
          error: (error) => handleErrors(error, this.notificationService),
        });
      },
    });
  }
}
