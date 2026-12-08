import {Routes} from "@angular/router";
import {ListComponent} from "@modules/dashboard/accounts/pages/list/list.component";

export const routes: Routes = [
  {
    path: '',
    component: ListComponent,
  },
  {
    path: ':id',
    loadComponent: () => import('@modules/dashboard/scope/pages/scope-detail/scope-detail.component').then(m => m.ScopeDetailComponent),
    data: {kind: 'account'},
  },
];
