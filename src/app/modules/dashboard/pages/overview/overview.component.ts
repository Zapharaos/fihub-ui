import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import {
  DashboardContentLayoutComponent
} from "@modules/dashboard/layouts/dashboard-content-layout/dashboard-content-layout.component";

interface Shortcut {
  route: string;
  icon: string;
  title: string;
  description: string;
}

@Component({
    selector: 'app-overview',
    imports: [
        RouterLink,
        TranslatePipe,
        DashboardContentLayoutComponent,
    ],
    templateUrl: './overview.component.html',
    styleUrl: './overview.component.scss'
})
export class OverviewComponent {
  // Analytics will come in a later phase: for now, quick access to the main pages
  protected readonly shortcuts: Shortcut[] = [
    {route: '/dashboard/transactions/add', icon: 'pi-plus', title: 'dashboard.shortcuts.add-transaction.title', description: 'dashboard.shortcuts.add-transaction.description'},
    {route: '/dashboard/transactions', icon: 'pi-book', title: 'dashboard.shortcuts.transactions.title', description: 'dashboard.shortcuts.transactions.description'},
    {route: '/dashboard/accounts', icon: 'pi-wallet', title: 'dashboard.shortcuts.accounts.title', description: 'dashboard.shortcuts.accounts.description'},
  ];
}
