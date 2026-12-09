import {Component, inject, OnInit, ViewChild} from '@angular/core';
import {
  DashboardContentLayoutComponent
} from "@modules/dashboard/layouts/dashboard-content-layout/dashboard-content-layout.component";
import {Button} from "primeng/button";
import {InputText} from "primeng/inputtext";
import {TranslatePipe, TranslateService} from "@ngx-translate/core";
import {applyFilterGlobal} from "@shared/utils/table";
import {Table, TableModule} from "primeng/table";
import {NotificationService} from "@shared/services/notification.service";
import {PrimeTemplate} from "primeng/api";
import {ModelsBroker, BrokerService} from "@core/api";
import {finalize} from "rxjs";
import {FormBuilder, FormsModule, ReactiveFormsModule, Validators} from "@angular/forms";
import {Tag} from "primeng/tag";
import {FileUploadHandlerEvent, FileUploadModule} from "primeng/fileupload";
import {DialogMode, DialogService} from "@shared/services/dialog.service";
import {Dialog} from "primeng/dialog";
import { NgTemplateOutlet } from "@angular/common";
import {ToggleSwitch} from "primeng/toggleswitch";
import {ButtonProps} from "primeng/types/button";
import {ConfirmService} from "@shared/services/confirm.service";
import {FormService} from "@shared/services/form.service";
import {BrokerImageService, BrokerWithImage} from "@shared/services/broker-image.service";
import {handleErrors, ResponseError} from "@shared/utils/errors";
import {Skeleton} from "primeng/skeleton";
import {PermissionDirective} from "@shared/directives/permission.directive";
import {EntityAvatarComponent} from "@shared/components/entity-avatar/entity-avatar.component";
import {RowMenuComponent} from "@shared/components/row-menu/row-menu.component";
import {AuthService} from "@core/services/auth.service";
import {MenuItem} from "primeng/api";

@Component({
    selector: 'app-admin-brokers',
  imports: [
    DashboardContentLayoutComponent,
    Button,
    InputText,
    TranslatePipe,
    PrimeTemplate,
    ReactiveFormsModule,
    TableModule,
    FormsModule,
    Tag,
    FileUploadModule,
    Dialog,
    ToggleSwitch,
    Skeleton,
    PermissionDirective,
    NgTemplateOutlet,
    EntityAvatarComponent,
    RowMenuComponent,
],
    templateUrl: './brokers.component.html',
    styleUrl: './brokers.component.scss'
})
export class BrokersComponent implements OnInit {

  // Global
  loading = true;

  // Table
  brokers!: BrokerWithImage[];
  @ViewChild('dt') dt: Table | undefined;
  protected readonly tablePropertiesFilter = ['name', 'disabled']
  private readonly authService = inject(AuthService);
  /** Row menus, cached by broker id so the popup keeps its model. */
  private readonly menus = new Map<string, MenuItem[]>();

  // Dialog
  dialogVisible = false;
  broker!: BrokerWithImage;

  // File upload
  fileUploadPropsUpdate: ButtonProps = {
    severity: 'contrast',
    outlined: true,
    size: 'small',
  }
  fileUploadPropsCreate: ButtonProps = {
    severity: 'primary',
  }

  constructor(
    private translateService: TranslateService,
    private notificationService: NotificationService,
    private confirmService: ConfirmService,
    private brokerService: BrokerService,
    private brokerImageService: BrokerImageService,
    private fb: FormBuilder,
    protected dialogService: DialogService,
    protected formService: FormService,
  ) {

    this.formService.init(this.fb.group({
      name: ['', Validators.required],
      disabled: [false, Validators.required],
    }))

    this.dialogService.init([
      {
        status: DialogMode.CREATE,
        titleLabel: 'admin.brokers.dialog.title',
        submitLabel: 'actions.update',
        action: this.createBroker.bind(this),
      },
      {
        status: DialogMode.UPDATE,
        titleLabel: 'admin.brokers.dialog.title',
        submitLabel: 'actions.update',
        action: this.updateBroker.bind(this),
      },
      {
        status: DialogMode.IMAGE,
        titleLabel: 'admin.brokers.dialog.image.label',
      },
    ]);

    this.dialogService.dialogVisibilityChange.subscribe((isVisible: boolean) => {
      this.dialogVisible = isVisible;
    });
  }

  ngOnInit() {
    this.loadBrokers()
  }

  // Load

  loadBrokers() {
    this.loading = true;
    this.brokerImageService.getBrokersWithImages().pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: (brokers: ModelsBroker[]) => {
        this.brokers = brokers;
        this.menus.clear();
      },
      error: (error: Error) => {
        handleErrors(error, this.notificationService);
      }
    })
  }

  // Utils

  getStatusValue(disabled: boolean): string {
    return disabled ? this.translateService.instant('admin.brokers.disabled.true') : this.translateService.instant('admin.brokers.disabled.false');
  }

  getStatusSeverity(disabled: boolean) {
    return disabled ? 'danger' : 'success';
  }

  // Table

  onRowSelect() {
    this.openDialog(DialogMode.UPDATE, this.broker);
  }

  onRowDelete(event: Event, broker:  ModelsBroker) {
    this.confirmService.showDeleteConfirmation({
      event: event,
      message: 'brokers.messages.delete-confirmation',
      accept: () => this.deleteBroker(broker),
    })
  }

  // Dialog

  openDialog(dialogMode: DialogMode, broker?: ModelsBroker) {
    this.dialogService.open(dialogMode);

    switch (dialogMode) {
      case DialogMode.CREATE:
        this.broker = {};
        this.formService.rollbackToDefault()
        break;
      case DialogMode.UPDATE:
        this.broker = {...broker};
        this.formService.patchValue(this.broker);
        break;
    }
  }

  closeDialog() {
    this.broker = {};
    this.formService.reset();
    this.dialogService.close();
  }

  // Brokers

  deleteBroker(broker: ModelsBroker) {
    this.loading = true;
    this.brokerService.deleteBroker(broker.id ?? '').pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: () => {
        this.loadBrokers();
        this.notificationService.showToastSuccess('brokers.messages.delete-success', {name: broker.name})
      },
      error: (error: Error) => {
        handleErrors(error, this.notificationService);
      },
    })
  }

  createBroker() {
    if (this.formService.isInvalid()) {
      return;
    }
    this.loading = true;
    this.brokerService.createBroker(this.formService.getFormValue()).pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: (broker: ModelsBroker) => {
        this.loadBrokers();
        this.notificationService.showToastSuccess('admin.brokers.messages.create-success', {name: broker.name});
        this.dialogService.open(DialogMode.IMAGE);
        this.broker = broker;
      },
      error: (error: Error) => {
        handleErrors(error, this.notificationService, this.handleBrokerErrors400.bind(this));
      }
    })
  }

  updateBroker() {
    if (this.formService.isInvalid()) {
      return;
    }
    this.loading = true;
    this.brokerService.updateBroker(this.broker.id!, this.formService.getFormValue()).pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: (broker: ModelsBroker) => {
        this.loadBrokers();
        this.notificationService.showToastSuccess('admin.brokers.messages.update-success', {name: broker.name});
        this.dialogService.close();
      },
      error: (error: Error) => {
        handleErrors(error, this.notificationService, this.handleBrokerErrors400.bind(this));
      }
    })
  }

  // Broker - Errors

  handleBrokerErrors400(error: ResponseError) {
    switch (error.message) {
      case 'name-required':
        this.formService.setFieldErrors('name', ['submit-required']);
        break;
      case 'name-used':
        this.formService.setFieldErrors('name', ['submit-used']);
        break;
      default:
        this.notificationService.showToastError('http.400.detail', undefined, 'http.400.summary')
        break;
    }
  }

  // Broker Images

  uploadBrokerImage(event: FileUploadHandlerEvent) {
    if (!this.broker.image_id) {
      this.createBrokerImage(event);
    } else {
      this.updateBrokerImage(event);
    }
  }

  createBrokerImage(event: FileUploadHandlerEvent) {
    this.brokerService.createBrokerImage(this.broker.id!, event.files[0]).pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: () => {
        this.loadBrokers();
        this.notificationService.showToastSuccess('admin.brokers.messages.update-success', {name: this.broker.name})
        if (this.dialogService.isActive(DialogMode.IMAGE)) {
          this.dialogService.close();
        }
      },
      error: (error: Error) => {
        handleErrors(error, this.notificationService);
      }
    })
  }

  updateBrokerImage(event: FileUploadHandlerEvent) {
    this.brokerService.updateBrokerImage(this.broker.id!, this.broker.image_id!, event.files[0]).pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: () => {
        this.loadBrokers();
        this.notificationService.showToastSuccess('admin.brokers.messages.update-success', {name: this.broker.name})
        // update image
        this.broker.imageUrl = URL.createObjectURL(event.files[0]);
      },
      error: (error: Error) => {
        handleErrors(error, this.notificationService);
      }
    })
  }

  protected readonly applyFilterGlobal = applyFilterGlobal;
  protected readonly DialogMode = DialogMode;

  /** Overflow menu of a row, limited to the actions the user is allowed to perform. */
  rowMenu(broker: BrokerWithImage): MenuItem[] {
    const key = broker.id ?? '';
    let items = this.menus.get(key);
    if (!items) {
      const t = (k: string) => this.translateService.instant(k);
      const can = (p: string) => this.authService.currentUserHasPermission(p);
      items = [
        ...(can('admin.brokers.update') ? [{label: t('actions.edit'), icon: 'pi pi-pencil', command: () => this.openDialog(DialogMode.UPDATE, broker)}] : []),
        ...(can('admin.brokers.delete') ? [{label: t('actions.delete'), icon: 'pi pi-trash', styleClass: 'text-red-500',
          command: (e: {originalEvent?: Event}) => this.onRowDelete(e.originalEvent as Event, broker)}] : []),
      ];
      this.menus.set(key, items);
    }
    return items;
  }
}
