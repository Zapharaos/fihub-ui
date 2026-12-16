import {UtcDatePipe} from "@shared/pipes/utc-date.pipe";
import {Component, inject, OnInit, ViewChild} from '@angular/core';
import {
  DashboardContentLayoutComponent
} from "@modules/dashboard/layouts/dashboard-content-layout/dashboard-content-layout.component";
import {InputText} from "primeng/inputtext";
import {TranslatePipe} from "@ngx-translate/core";
import {applyFilterGlobal} from "@shared/utils/table";
import {Router} from "@angular/router";
import {Table, TableModule} from "primeng/table";
import { NgTemplateOutlet } from "@angular/common";
import {PrimeTemplate} from "primeng/api";
import {Skeleton} from "primeng/skeleton";
import {ModelsUser, SecurityService, ModelsUserWithRoles, UserService} from "@core/api";
import {finalize} from "rxjs";
import {handleErrors} from "@shared/utils/errors";
import {NotificationService} from "@shared/services/notification.service";
import {Tag} from "primeng/tag";
import {DialogMode} from "@shared/services/dialog.service";
import {PermissionDirective} from "@shared/directives/permission.directive";
import {UserAvatarComponent} from "@shared/components/user-avatar/user-avatar.component";
import {RowMenuComponent} from "@shared/components/row-menu/row-menu.component";
import {ConfirmService} from "@shared/services/confirm.service";
import {AuthService} from "@core/services/auth.service";
import {MenuItem} from "primeng/api";
import {TranslateService} from "@ngx-translate/core";

@Component({
  selector: 'app-list',
  imports: [UtcDatePipe,
    DashboardContentLayoutComponent,
    InputText,
    TranslatePipe,
    PrimeTemplate,
    Skeleton,
    TableModule,
    Tag,
    PermissionDirective,
    NgTemplateOutlet,
    UserAvatarComponent,
    RowMenuComponent,
],
  templateUrl: './list.component.html',
  styleUrl: './list.component.scss'
})
export class ListComponent implements OnInit {

  // Global
  loading = true;

  // Table
  user!: ModelsUser;
  users: ModelsUser[] = []
  @ViewChild('dt') dt: Table | undefined;

  protected readonly tablePropertiesFilter = ['email', 'roleValues', 'created_at', 'updated_at'];

  constructor(
    private router: Router,
    private securityService: SecurityService,
    private notificationService: NotificationService,
  ) { }

  private readonly userService = inject(UserService);
  private readonly confirmService = inject(ConfirmService);
  private readonly authService = inject(AuthService);
  private readonly translateService = inject(TranslateService);
  private readonly menus = new Map<string, MenuItem[]>();

  ngOnInit() {
    this.loadUsers();
  }

  // Load

  loadUsers() {
    this.loading = true;
    this.securityService.listUsersWithRoles().pipe(finalize(() => {
      this.loading = false
    })).subscribe({
      next: (users: ModelsUserWithRoles[]) => {
        this.users = users;
      },
      error: (error) => {
        handleErrors(error, this.notificationService);
      }
    })
  }

  // Table

  onRowSelect() {
    this.router.navigate([`/dashboard/admin/users/${this.user.ID}/update`]);
  }

  // Delete

  onRowDelete(event: Event, user: ModelsUser) {
    this.confirmService.showDeleteConfirmation({
      event: event,
      message: 'admin.users.delete.message',
      messageParams: {email: user.email},
      accept: () => this.deleteUser(user),
    });
  }

  deleteUser(user: ModelsUser) {
    this.loading = true;
    this.userService.deleteUser(user.ID!).subscribe({
      next: () => {
        this.loadUsers();
        this.notificationService.showToastSuccess('admin.users.messages.delete-success', {email: user.email});
      },
      error: (error) => {
        this.loading = false;
        handleErrors(error, this.notificationService);
      }
    })
  }

  /** Overflow menu of a row, limited to the actions the admin is allowed to perform (never deleting themselves). */
  rowMenu(user: ModelsUser): MenuItem[] {
    const key = String(user.ID ?? '');
    let items = this.menus.get(key);
    if (!items) {
      const t = (k: string) => this.translateService.instant(k);
      const can = (p: string) => this.authService.currentUserHasPermission(p);
      const self = user.ID === this.authService.currentUser?.ID;
      items = [
        ...(can('admin.users.update') ? [{label: t('admin.users.actions.edit-roles'), icon: 'pi pi-pencil',
          command: () => this.router.navigate([`/dashboard/admin/users/${user.ID}/update`])}] : []),
        ...(can('admin.users.delete') && !self ? [{label: t('actions.delete'), icon: 'pi pi-trash', styleClass: 'text-red-500',
          command: (e: {originalEvent?: Event}) => this.onRowDelete(e.originalEvent as Event, user)}] : []),
      ];
      this.menus.set(key, items);
    }
    return items;
  }

  protected readonly applyFilterGlobal = applyFilterGlobal;
  protected readonly DialogMode = DialogMode;
}
