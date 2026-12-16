import {Component, inject} from '@angular/core';
import {RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';
import {TranslatePipe} from '@ngx-translate/core';
import {AuthService} from '@core/services/auth.service';

interface AdminLink {
  path: string;
  label: string;
  icon: string;
  permission: string;
  exact?: boolean;
}

interface AdminGroup {
  label: string;
  links: AdminLink[];
}

/** Admin shell: page header, grouped side navigation (a scrollable row on small screens) and the outlet. */
@Component({
  selector: 'app-admin-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, TranslatePipe],
  template: `
    <div class="flex flex-col gap-8">
      <header class="flex flex-col gap-1">
        <h1 class="text-xl font-semibold tracking-tight m-0">{{ 'nav.group.administration' | translate }}</h1>
        <p class="text-sm text-surface-500 dark:text-surface-400 m-0">{{ 'admin.subtitle' | translate }}</p>
      </header>

      <div class="grid grid-cols-1 lg:grid-cols-[13rem_minmax(0,1fr)] gap-6 lg:gap-10 items-start">
        <nav class="flex lg:flex-col gap-1 lg:gap-5 overflow-x-auto lg:sticky lg:top-6 pb-1 lg:pb-0 border-b lg:border-b-0 border-surface-200 dark:border-surface-800">
          @for (group of visibleGroups(); track group.label) {
            <div class="flex lg:flex-col gap-1 lg:gap-0.5">
              <span class="hidden lg:block px-3 pb-1 text-xs font-medium uppercase tracking-wide text-surface-400">{{ group.label | translate }}</span>
              @for (link of group.links; track link.path) {
                <a [routerLink]="link.path"
                   routerLinkActive="!bg-primary-500/10 !text-primary-600 dark:!text-primary-400 font-medium"
                   [routerLinkActiveOptions]="{exact: link.exact ?? false}"
                   class="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-surface-600 dark:text-surface-300 hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors whitespace-nowrap no-underline">
                  <i class="pi {{ link.icon }} text-sm"></i>
                  {{ link.label | translate }}
                </a>
              }
            </div>
          }
        </nav>

        <main class="min-w-0">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class AdminLayoutComponent {
  private readonly auth = inject(AuthService);

  private readonly groups: AdminGroup[] = [
    {label: 'admin.nav.general', links: [
      {path: '/dashboard/admin', label: 'admin.overview.title', icon: 'pi-th-large', permission: 'front.admin.overview', exact: true},
    ]},
    {label: 'admin.nav.access', links: [
      {path: '/dashboard/admin/users', label: 'admin.users.title', icon: 'pi-users', permission: 'front.admin.users'},
      {path: '/dashboard/admin/roles', label: 'admin.roles.title', icon: 'pi-key', permission: 'front.admin.roles'},
      {path: '/dashboard/admin/sso', label: 'admin.sso.title', icon: 'pi-sign-in', permission: 'admin.settings.update'},
    ]},
    {label: 'admin.nav.data', links: [
      {path: '/dashboard/admin/brokers', label: 'admin.brokers.title', icon: 'pi-building', permission: 'front.admin.brokers'},
      {path: '/dashboard/admin/sync', label: 'admin.sync.title', icon: 'pi-sync', permission: 'front.admin.sync'},
    ]},
    {label: 'admin.nav.system', links: [
      {path: '/dashboard/admin/email', label: 'admin.email.title', icon: 'pi-envelope', permission: 'admin.settings.read'},
      {path: '/dashboard/admin/audit', label: 'admin.audit.title', icon: 'pi-history', permission: 'front.admin.audit'},
    ]},
  ];

  protected visibleGroups(): AdminGroup[] {
    return this.groups
      .map(g => ({...g, links: g.links.filter(l => this.auth.currentUserHasPermission(l.permission))}))
      .filter(g => g.links.length > 0);
  }
}
