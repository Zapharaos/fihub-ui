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
import {MenuItem, PrimeTemplate} from "primeng/api";
import {
  ModelsRoleWithPermissions,
  SecurityService
} from "@core/api";
import {finalize} from "rxjs";
import {FormsModule, ReactiveFormsModule} from "@angular/forms";
import {FileUploadModule} from "primeng/fileupload";
import { NgTemplateOutlet } from "@angular/common";
import {ConfirmService} from "@shared/services/confirm.service";
import {FormService} from "@shared/services/form.service";
import {handleErrors} from "@shared/utils/errors";
import {Skeleton} from "primeng/skeleton";
import {Router, RouterLink} from "@angular/router";
import {RoleStore} from "@modules/dashboard/admin/roles/stores/role.service";
import {PermissionDirective} from "@shared/directives/permission.directive";
import {RowMenuComponent} from "@shared/components/row-menu/row-menu.component";
import {AuthService} from "@core/services/auth.service";

@Component({
    selector: 'app-admin-roles',
  imports: [
    DashboardContentLayoutComponent,
    InputText,
    TranslatePipe,
    PrimeTemplate,
    ReactiveFormsModule,
    TableModule,
    FormsModule,
    FileUploadModule,
    Skeleton,
    Button,
    RouterLink,
    PermissionDirective,
    NgTemplateOutlet,
    RowMenuComponent,
],
    templateUrl: './list.component.html',
    styleUrl: './list.component.scss'
})
export class ListComponent implements OnInit {

  // Global
  loading = true;

  // Table
  role!: ModelsRoleWithPermissions
  roles: ModelsRoleWithPermissions[] = []
  @ViewChild('dt') dt: Table | undefined;

  protected readonly tablePropertiesFilter = ['name', 'permissionValues'];
  private readonly authService = inject(AuthService);
  private readonly translateService = inject(TranslateService);
  /** Row menus, cached by role id so the popup keeps its model. */
  private readonly menus = new Map<string, MenuItem[]>();

  constructor(
    private router: Router,
    private notificationService: NotificationService,
    protected formService: FormService,
    private securityService: SecurityService,
    private roleStore: RoleStore,
    private confirmService: ConfirmService,
  ) { }

  ngOnInit() {
    this.loadRoles()
  }

  // Load

  loadRoles() {
    this.loading = true;
    this.securityService.listRoles().pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: (roles: ModelsRoleWithPermissions[]) => {
        this.roles = roles;
        this.menus.clear();
      },
      error: (error: Error) => {
        handleErrors(error, this.notificationService);
      }
    })
  }

  // Table

  onRowSelect(role: ModelsRoleWithPermissions) {
    // Store role
    this.roleStore.role = role;

    // Navigate to update page
    this.router.navigate(['/dashboard/admin/roles', role?.id, 'update']);
  }

  onRowDelete(event: Event, role: ModelsRoleWithPermissions) {
    this.confirmService.showDeleteConfirmation({
      event: event,
      accept: () => this.deleteRole(role),
    });
  }

  // Roles

  deleteRole(role: ModelsRoleWithPermissions) {
    this.loading = true;
    this.securityService.deleteRole(role.id!).pipe(finalize(() => {
      this.loading = false;
    })).subscribe({
      next: () => {
        this.loadRoles();
        this.notificationService.showToastSuccess('admin.roles.messages.delete-success', {name: role.name})
      },
      error: (error: Error) => {
        handleErrors(error, this.notificationService);
      },
    })
  }

  protected readonly applyFilterGlobal = applyFilterGlobal;

  /** Overflow menu of a row, limited to the actions the user is allowed to perform. */
  rowMenu(role: ModelsRoleWithPermissions): MenuItem[] {
    const key = String(role.id ?? '');
    let items = this.menus.get(key);
    if (!items) {
      const t = (k: string) => this.translateService.instant(k);
      const can = (p: string) => this.authService.currentUserHasPermission(p);
      items = [
        ...(can('admin.roles.update') ? [{label: t('actions.edit'), icon: 'pi pi-pencil', command: () => this.onRowSelect(role)}] : []),
        ...(can('admin.roles.delete') ? [{label: t('actions.delete'), icon: 'pi pi-trash', styleClass: 'text-red-500',
          command: (e: {originalEvent?: Event}) => this.onRowDelete(e.originalEvent as Event, role)}] : []),
      ];
      this.menus.set(key, items);
    }
    return items;
  }
}
