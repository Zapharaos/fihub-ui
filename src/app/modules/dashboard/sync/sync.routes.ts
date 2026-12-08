import {Routes} from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/runs/runs.component').then(m => m.SyncRunsComponent),
  },
  {
    path: ':id',
    loadComponent: () => import('./pages/detail/run-detail.component').then(m => m.SyncRunDetailComponent),
  },
];
