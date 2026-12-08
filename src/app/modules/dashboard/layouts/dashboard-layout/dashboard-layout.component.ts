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
        id: 'portfolio',
        label: 'nav.group.portfolio',
        items: [
          {label: 'accounts.title', route: '/dashboard/accounts', icon: 'pi-wallet'},
          {label: 'brokers.title', route: '/dashboard/brokers', icon: 'pi-building'},
          {label: 'transactions.title', route: '/dashboard/transactions', icon: 'pi-book'},
          {label: 'imports.title', route: '/dashboard/imports', icon: 'pi-upload'},
          {label: 'tax.title', route: '/dashboard/tax', icon: 'pi-percentage'},
        ],
      },
    ],
    bottom: [
      {label: 'notifications.title', route: '/notifications', icon: 'pi-bell', badge: 'notifications'},
      {label: 'nav.group.administration', route: '/dashboard/admin', icon: 'pi-shield', permission: 'front.admin.overview'},
      {label: 'settings.title', route: '/settings', icon: 'pi-cog'},
    ],
  };
}
