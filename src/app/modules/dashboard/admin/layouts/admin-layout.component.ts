import {Component, inject} from '@angular/core';
import {RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';
import {TranslatePipe} from '@ngx-translate/core';
import {AuthService} from '@core/services/auth.service';

interface AdminTab {
  path: string;
  label: string;
  permission: string;
  exact?: boolean;
}

/** Admin shell (same format as purch's admin): page header + underline tabs + outlet. */
@Component({
  selector: 'app-admin-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, TranslatePipe],
  template: `
    <div class="flex flex-col gap-8">
      <header class="flex flex-col gap-1">
        <h1 class="text-xl font-semibold tracking-tight m-0">{{ 'nav.group.administration' | translate }}</h1>
        <p class="text-sm text-surface-500 dark:text-surface-400 m-0">{{ 'admin.subtitle' | translate }}</p>
      </header>

      <nav class="flex gap-1 border-b border-surface-200 dark:border-surface-800 -mb-px overflow-x-auto">
        @for (tab of visibleTabs(); track tab.path) {
          <a [routerLink]="tab.path"
             routerLinkActive="!border-primary-500 !text-primary-500 font-medium"
             [routerLinkActiveOptions]="{exact: tab.exact ?? false}"
             class="px-4 py-2.5 text-sm border-b-2 border-transparent text-surface-500 dark:text-surface-400 hover:text-surface-800 dark:hover:text-surface-200 transition-colors whitespace-nowrap no-underline">
            {{ tab.label | translate }}
          </a>
        }
      </nav>

      <router-outlet />
    </div>
  `,
})
export class AdminLayoutComponent {
  private readonly auth = inject(AuthService);

  private readonly tabs: AdminTab[] = [
    {path: '/dashboard/admin', label: 'admin.overview.title', permission: 'front.admin.overview', exact: true},
    {path: '/dashboard/admin/brokers', label: 'admin.brokers.title', permission: 'front.admin.brokers'},
    {path: '/dashboard/admin/users', label: 'admin.users.title', permission: 'front.admin.users'},
    {path: '/dashboard/admin/roles', label: 'admin.roles.title', permission: 'front.admin.roles'},
    {path: '/dashboard/admin/sync', label: 'admin.sync.title', permission: 'front.admin.sync'},
    {path: '/dashboard/admin/email', label: 'admin.email.title', permission: 'admin.settings.read'},
    {path: '/dashboard/admin/audit', label: 'admin.audit.title', permission: 'front.admin.audit'},
    {path: '/dashboard/admin/sso', label: 'admin.sso.title', permission: 'admin.settings.update'},
  ];

  protected visibleTabs(): AdminTab[] {
    return this.tabs.filter(t => this.auth.currentUserHasPermission(t.permission));
  }
}
