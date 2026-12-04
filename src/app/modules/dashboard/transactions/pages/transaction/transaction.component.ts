import {Component, OnInit} from '@angular/core';
import {
  DashboardContentLayoutComponent
} from "@modules/dashboard/layouts/dashboard-content-layout/dashboard-content-layout.component";
import {ActivatedRoute, Router} from "@angular/router";
import {TransactionsService} from "@core/api";
import {Button} from "primeng/button";
import {TransactionStore} from "@modules/dashboard/transactions/stores/transaction.service";
import {finalize} from "rxjs";
import {NotificationService} from "@shared/services/notification.service";
import { TabsModule } from 'primeng/tabs';
import {TranslatePipe} from "@ngx-translate/core";
import {ConfirmService} from "@shared/services/confirm.service";
import {BrokerImageService, TransactionWithImage} from "@shared/services/broker-image.service";
import {handleErrors} from "@shared/utils/errors";
import {Skeleton} from "primeng/skeleton";
import {Tag} from "primeng/tag";
import {UtcDatePipe} from "@shared/pipes/utc-date.pipe";
import {DecimalAmountPipe} from "@shared/pipes/decimal-amount.pipe";
import {DISPLAY_SIGNIFICANT_DIGITS} from "@shared/utils/decimal";
import {Tooltip} from "primeng/tooltip";
import {transactionTypeLabel, transactionTypeSeverity} from "@shared/utils/transaction-types";

@Component({
    selector: 'app-transaction',
  imports: [
    DashboardContentLayoutComponent,
    Button,
    TabsModule,
    TranslatePipe,
    Skeleton,
    Tag,
    UtcDatePipe,
    DecimalAmountPipe,
    Tooltip,
  ],
    templateUrl: './transaction.component.html',
    styleUrl: './transaction.component.scss'
})
export class TransactionComponent implements OnInit {

  protected readonly displayDigits = DISPLAY_SIGNIFICANT_DIGITS;

  protected readonly transactionTypeLabel = transactionTypeLabel;
  protected readonly transactionTypeSeverity = transactionTypeSeverity;

  loading = false;
  transaction: TransactionWithImage | undefined;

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
    // Retrieve transaction data
    this.transaction = this.transactionStore.transaction;

    // If the transaction is already loaded
    if (this.transaction) {
      return;
    }

    // If the transaction is not loaded, then retrieve it from the API
    this.loading = true;
    const transactionID = this.route.snapshot.paramMap.get('id');
    this.brokerImageService.getTransactionWithImage(transactionID!).pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: (transaction: TransactionWithImage) => {
        this.transactionStore.transaction = transaction;
        this.transaction = transaction;
      },
      error: (error) => {
        handleErrors(error, this.notificationService);
        // Could not retrieve the transaction : nothing to do on this page
        this.router.navigate(['/dashboard/transactions']);
        return false;
      }
    })
  }

  routeToUpdate() {
    this.transactionStore.transaction = this.transaction;
    this.router.navigate(['/dashboard/transactions', this.transaction?.id, 'update']);
  }

  deleteTransaction(event: Event) {
    this.confirmService.showDeleteConfirmation({
      event: event,
      accept: () => {
        this.transactionsService.deleteTransaction(this.transaction!.id!).pipe(finalize(() => {
          this.loading = false;
        })).subscribe({
          next: () => {
            // Success : navigate back to transactions page
            this.router.navigate(['/dashboard/transactions']).then(() => {
              this.notificationService.showToastSuccess('transactions.messages.delete-success');
            });
          },
          error: (error) => {
            handleErrors(error, this.notificationService);
          }
        })
      },
    })
  }
}
