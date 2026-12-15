import {Routes} from "@angular/router";
import {AdminLayoutComponent} from "@modules/dashboard/admin/layouts/admin-layout.component";
import {OverviewComponent} from "@modules/dashboard/admin/pages/overview/overview.component";
import {BrokersComponent} from "@modules/dashboard/admin/pages/brokers/brokers.component";
import {permissionGuard} from "@shared/guards/permission.guard";

export const routes: Routes = [
  {
    path: '',
    component: AdminLayoutComponent,
    children: [
      {
        path: '',
        component: OverviewComponent,
      },
      {
        path: 'brokers',
        component: BrokersComponent,
        canActivate: [permissionGuard],
        data: {
          permission: 'admin.brokers.list',
        }
      },
      {
        path: 'audit',
        loadComponent: () => import('./pages/audit/audit.component').then(m => m.AuditComponent),
        canActivate: [permissionGuard],
        data: {
          permission: 'admin.audit.list',
        }
      },
      {
        path: 'sync',
        loadComponent: () => import('./pages/sync/sync.component').then(m => m.AdminSyncComponent),
        canActivate: [permissionGuard],
        data: {
          permission: 'front.admin.sync',
        }
      },
      {
        path: 'sso',
        loadComponent: () => import('./pages/sso/sso.component').then(m => m.AdminSsoComponent),
        canActivate: [permissionGuard],
        data: {
          permission: 'admin.settings.update',
        }
      },
      {
        path: 'email',
        loadComponent: () => import('./pages/email-settings/email-settings.component').then(m => m.EmailSettingsComponent),
        canActivate: [permissionGuard],
        data: {
          permission: 'admin.settings.read',
        }
      },
      {
        path: 'roles',
        loadChildren: () => import('./roles/roles.routes').then(m => m.routes),
      },
      {
        path: 'users',
        loadChildren: () => import('./users/users.routes').then(m => m.routes),
      }
    ],
  },
];
