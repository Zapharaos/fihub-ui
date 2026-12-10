import {Routes} from "@angular/router";
import {OverviewComponent} from "@modules/dashboard/pages/overview/overview.component";

export const routes: Routes = [
  {
    path: '',
    component: OverviewComponent,
  },
  {
    path: 'admin',
    loadChildren: () => import('./admin/admin.routes').then(m => m.routes),
  },
  {
    path: 'accounts',
    loadChildren: () => import('./accounts/accounts.routes').then(m => m.routes),
  },
  {
    path: 'imports',
    loadChildren: () => import('./imports/imports.routes').then(m => m.routes),
  },
  {
    path: 'brokers',
    loadChildren: () => import('./brokers/brokers.routes').then(m => m.routes),
  },
  {
    path: 'assets',
    loadChildren: () => import('./assets/assets.routes').then(m => m.routes),
  },
  {
    path: 'analysis',
    loadChildren: () => import('./analysis/analysis.routes').then(m => m.routes),
  },
  {
    path: 'tax',
    loadChildren: () => import('./tax/tax.routes').then(m => m.routes),
  },
  {
    path: 'sync',
    loadChildren: () => import('./sync/sync.routes').then(m => m.routes),
  },
  {
    path: 'transactions',
    loadChildren: () => import('./transactions/transactions.routes').then(m => m.routes),
  },
];
