import {Component} from '@angular/core';
import {BasicLayoutComponent} from "@shared/layouts/basic-layout/basic-layout.component";
import {LayoutNav} from "@shared/models/layout-item";

@Component({
  selector: 'app-overview-layout',
  imports: [
    BasicLayoutComponent,
  ],
  templateUrl: './dashboard-layout.component.html',
  styleUrl: './dashboard-layout.component.scss'
})
export class DashboardLayoutComponent {
  nav: LayoutNav = {
    groups: [
      {
        id: 'home',
        items: [
          {label: 'dashboard.title', route: '/dashboard/', icon: 'pi-home', routeActiveExact: true},
        ],
      },
      {
        id: 'wealth',
        label: 'nav.group.wealth',
        items: [
          {label: 'accounts.title', route: '/dashboard/accounts', icon: 'pi-wallet'},
          {label: 'brokers.title', route: '/dashboard/brokers', icon: 'pi-building'},
          {label: 'transactions.title', route: '/dashboard/transactions', icon: 'pi-arrow-right-arrow-left'},
          {label: 'imports.title', route: '/dashboard/imports', icon: 'pi-upload'},
        ],
      },
      {
        id: 'analysis',
        label: 'nav.group.analysis',
        items: [
          {label: 'tax.title', route: '/dashboard/tax', icon: 'pi-percentage'},
        ],
      },
      {
        id: 'sync',
        label: 'nav.group.sync',
        items: [
          {label: 'sync.nav', route: '/dashboard/sync', icon: 'pi-sync'},
        ],
      },
      {
        id: 'admin',
        label: 'nav.group.administration',
        items: [
          {label: 'admin.overview.title', route: '/dashboard/admin', icon: 'pi-shield', permission: 'front.admin.overview', routeActiveExact: true},
          {label: 'admin.sync.nav', route: '/dashboard/admin/sync', icon: 'pi-server', permission: 'front.admin.sync'},
          {label: 'admin.users.title', route: '/dashboard/admin/users', icon: 'pi-users', permission: 'front.admin.users'},
        ],
      },
    ],
    bottom: [
      {label: 'notifications.title', route: '/notifications', icon: 'pi-bell', badge: 'notifications'},
      {label: 'settings.title', route: '/settings', icon: 'pi-cog'},
    ],
  };
}
