import {Component, OnInit, ViewChild} from '@angular/core';
import {TranslatePipe} from "@ngx-translate/core";
import {ButtonModule} from "primeng/button";
import {Table, TableModule} from "primeng/table";
import {IconField} from "primeng/iconfield";
import {InputIcon} from "primeng/inputicon";
import {InputTextModule} from "primeng/inputtext";

import {FormsModule, ReactiveFormsModule} from '@angular/forms';
import {finalize} from "rxjs";
import {BrokerService, ModelsBroker, ModelsBrokerUser} from "@core/api";
import {AuthService} from "@core/services/auth.service";
import {NotificationService} from "@shared/services/notification.service";
import {RouterLink} from "@angular/router";
import {
  DashboardContentLayoutComponent
} from "@modules/dashboard/layouts/dashboard-content-layout/dashboard-content-layout.component";
import {applyFilterGlobal} from "@shared/utils/table";
import {ConfirmService} from "@shared/services/confirm.service";
import {BrokerImageService, UserBrokerWithImage} from "@shared/services/broker-image.service";
import {handleErrors} from "@shared/utils/errors";
import {Skeleton} from "primeng/skeleton";

@Component({
    selector: 'app-brokers-list',
    imports: [
    TranslatePipe,
    TableModule,
    IconField,
    InputIcon,
    InputTextModule,
    ButtonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    DashboardContentLayoutComponent,
    Skeleton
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

  constructor(
    private authService: AuthService,
    private notificationService: NotificationService,
    private confirmService: ConfirmService,
    private brokerService: BrokerService,
    private brokerImageService: BrokerImageService,
  ) { }

  ngOnInit() {
    this.canEdit = this.authService.currentUserHasPermission('admin.brokers.update');
    this.loadBrokers()
  }

  // Brokers

  loadBrokers() {
    this.loading = true;
    this.brokerImageService.getUsersBrokersWithImages().pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: (brokers: UserBrokerWithImage[]) => {
        this.userBrokers = brokers;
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
