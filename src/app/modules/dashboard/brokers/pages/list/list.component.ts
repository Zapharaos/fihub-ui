import {Component, OnInit, ViewChild} from '@angular/core';
import {TranslatePipe} from "@ngx-translate/core";
import {ButtonModule} from "primeng/button";
import {Table, TableModule} from "primeng/table";
import {InputTextModule} from "primeng/inputtext";

import {FormsModule, ReactiveFormsModule} from '@angular/forms';
import {finalize} from "rxjs";
import {BrokerService, ModelsBroker, ModelsBrokerUser, ModelsPortfolioSummary, PortfolioService} from "@core/api";
import {MenuItem} from "primeng/api";
import {TranslateService} from "@ngx-translate/core";
import {EntityAvatarComponent} from "@shared/components/entity-avatar/entity-avatar.component";
import {RowMenuComponent} from "@shared/components/row-menu/row-menu.component";
import {MoneyPipe} from "@shared/pipes/money.pipe";
import {PercentValuePipe} from "@shared/pipes/percent-value.pipe";
import {signClass} from "@shared/utils/portfolio";
import {AuthService} from "@core/services/auth.service";
import {NotificationService} from "@shared/services/notification.service";
import {Router, RouterLink} from "@angular/router";
import {
  DashboardContentLayoutComponent
} from "@modules/dashboard/layouts/dashboard-content-layout/dashboard-content-layout.component";
import {applyFilterGlobal} from "@shared/utils/table";
import {ConfirmService} from "@shared/services/confirm.service";
import {BrokerImageService, UserBrokerWithImage} from "@shared/services/broker-image.service";
import {handleErrors} from "@shared/utils/errors";
import {Skeleton} from "primeng/skeleton";
import {TransactionExportDialogComponent} from "@modules/dashboard/transactions/components/export-dialog/export-dialog.component";


import {AllocationDonutComponent} from "@modules/dashboard/pages/overview/allocation-donut.component";
import {Allocation, allocationFrom, allocationTotal} from "@modules/dashboard/pages/overview/chart-utils";
@Component({
    selector: 'app-brokers-list',
    imports: [AllocationDonutComponent, 
    TranslatePipe,
    TableModule,
    InputTextModule,
    ButtonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    DashboardContentLayoutComponent,
    Skeleton,
    EntityAvatarComponent,
    RowMenuComponent,
    MoneyPipe,
    PercentValuePipe,
    TransactionExportDialogComponent,
],
    templateUrl: './list.component.html',
    styleUrl: './list.component.scss'
})
export class ListComponent implements OnInit {

  loading = true;
  userBrokers!: UserBrokerWithImage[];
  /** Original broker names of the rows being edited, by broker ID. */
  editedNames: Record<string, string | undefined> = {};
  protected readonly tablePropertiesFilter = ['broker.name']
  @ViewChild('dt') dt: Table | undefined;

  /** Editing a broker (PUT /broker/{id}) requires the admin permission. */
  canEdit = false;

  protected readonly signClass = signClass;
  summaries = new Map<string, ModelsPortfolioSummary>();
  baseCurrency: string | undefined;
  summariesLoading = true;
  private menus = new Map<string, MenuItem[]>();

  /** Export dialog: selected rows (or the row of the menu), none = all. */
  selected: UserBrokerWithImage[] = [];
  exportVisible = false;
  exportIds: string[] = [];

  openExport(ids: string[]): void {
    this.exportIds = ids;
    this.exportVisible = true;
  }

  selectedIds(): string[] {
    return this.selected.map(b => b.broker.id ?? '');
  }

  constructor(
    private authService: AuthService,
    private notificationService: NotificationService,
    private confirmService: ConfirmService,
    private brokerService: BrokerService,
    private brokerImageService: BrokerImageService,
    private portfolioService: PortfolioService,
    private translateService: TranslateService,
    private router: Router,
  ) { }

  ngOnInit() {
    this.canEdit = this.authService.currentUserHasPermission('admin.brokers.update');
    this.loadBrokers()
    this.loadSummaries();
  }

  loadSummaries() {
    this.summariesLoading = true;
    this.portfolioService.getPortfolioBrokerSummaries().pipe(finalize(() => this.summariesLoading = false)).subscribe({
      next: result => {
        this.baseCurrency = result.base_currency;
        this.summaries = new Map((result.items ?? []).map(i => [i.id ?? '', i]));
      },
      error: () => this.summaries = new Map(),
    });
  }

  summary(userBroker: UserBrokerWithImage): ModelsPortfolioSummary | undefined {
    return this.summaries.get(userBroker.broker.id ?? '');
  }

  protected readonly allocationTotal = allocationTotal;

  /** Market value by broker (doughnut). */
  brokerAllocation(): Allocation[] {
    return allocationFrom((this.userBrokers ?? []).map(b => ({
      id: b.broker.id ?? '', label: b.broker.name ?? '', image: null, value: this.summary(b)?.market_value,
    })));
  }

  /** Share of the unrealized gains by broker (gains only). */
  pnlAllocation(): Allocation[] {
    return allocationFrom((this.userBrokers ?? []).map(b => ({
      id: b.broker.id ?? '', label: b.broker.name ?? '', value: this.summary(b)?.unrealized_pnl,
    })));
  }

  get totals() {
    const items = [...this.summaries.values()];
    const sum = (key: keyof ModelsPortfolioSummary) => String(items.reduce((acc, i) => acc + (parseFloat(i[key] as string ?? '') || 0), 0));
    return {
      brokers: this.userBrokers?.length ?? 0,
      accounts: items.reduce((acc, i) => acc + (i.account_ids?.length ?? 0), 0),
      value: sum('market_value'), unrealized: sum('unrealized_pnl'), realized: sum('realized_pnl'), income: sum('income'), fees: sum('fees'),
    };
  }

  open(userBroker: UserBrokerWithImage) {
    if (userBroker.broker.id && this.editedNames[userBroker.broker.id] === undefined) {
      this.router.navigate(['/dashboard/brokers', userBroker.broker.id]);
    }
  }

  rowMenu(userBroker: UserBrokerWithImage): MenuItem[] {
    const id = userBroker.broker.id ?? '';
    let items = this.menus.get(id);
    if (!items) {
      const t = (k: string) => this.translateService.instant(k);
      items = [
        {label: t('actions.view'), icon: 'pi pi-eye', command: () => this.open(userBroker)},
        {label: t('accounts.actions.transactions'), icon: 'pi pi-list', command: () => this.router.navigate(['/dashboard/transactions'], {queryParams: {broker_id: id}})},
        {label: t('transactions.export.button'), icon: 'pi pi-download', command: () => this.openExport([id])},
        {label: t('actions.edit'), icon: 'pi pi-pencil', visible: this.canEdit, command: () => {
          this.onRowEditInit(userBroker);
          this.dt?.initRowEdit(userBroker);
        }},
        {separator: true},
        {label: t('actions.delete'), icon: 'pi pi-trash', styleClass: 'text-red-500', command: (e) => this.onRowDelete(e.originalEvent as Event, userBroker)},
      ];
      this.menus.set(id, items);
    }
    return items;
  }

  // Brokers

  loadBrokers() {
    this.loading = true;
    this.brokerImageService.getUsersBrokersWithImages().pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: (brokers: UserBrokerWithImage[]) => {
        this.userBrokers = brokers;
        this.menus.clear();
      },
      error: (error: Error) => {
        handleErrors(error, this.notificationService);
      }
    })
  }

  deleteBroker(broker: ModelsBrokerUser) {
    this.loading = true;
    if (broker.broker?.id) {
      this.brokerService.deleteUserBroker(broker.broker.id).pipe(finalize(() => {
        this.loading = false;
      })).subscribe({
        next: () => {
          this.loadBrokers()
          this.notificationService.showToastSuccess('brokers.messages.delete-success', {name: broker.broker?.name})
        },
        error: (error: Error) => {
          handleErrors(error, this.notificationService);
        }
      })
    }
  }

  // Table

  onRowEditInit(userBroker: UserBrokerWithImage) {
    this.editedNames[userBroker.broker.id as string] = userBroker.broker.name;
  }

  onRowEditCancel(userBroker: UserBrokerWithImage) {
    userBroker.broker.name = this.editedNames[userBroker.broker.id as string];
    delete this.editedNames[userBroker.broker.id as string];
  }

  onWrapperRowEditSave(userBroker: UserBrokerWithImage) {
    const broker = userBroker.broker;
    const originalName = this.editedNames[broker.id as string];
    delete this.editedNames[broker.id as string];

    const name = broker.name?.trim();
    if (!broker.id || !name) {
      // Invalid name: restore the original value
      broker.name = originalName;
      return;
    }

    const input: ModelsBroker = {name, disabled: broker.disabled, image_id: broker.image_id};
    this.loading = true;
    this.brokerService.updateBroker(broker.id, input).pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: (updated: ModelsBroker) => {
        broker.name = updated.name;
        this.notificationService.showToastSuccess('brokers.messages.edit-success', {name: updated.name});
      },
      error: (error: Error) => {
        broker.name = originalName;
        handleErrors(error, this.notificationService);
      }
    })
  }

  onRowDelete(event: Event, broker: ModelsBrokerUser) {
    this.confirmService.showDeleteConfirmation({
      event: event,
      message: 'brokers.messages.delete-confirmation',
      accept: () => this.deleteBroker(broker),
    })
  }

  // Utils - Table
  protected readonly applyFilterGlobal = applyFilterGlobal;
}
