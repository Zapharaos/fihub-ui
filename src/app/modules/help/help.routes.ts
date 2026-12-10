import {Routes} from "@angular/router";

export const routes: Routes = [
  {path: '', loadComponent: () => import('./pages/help/help.component').then(m => m.HelpComponent)},
  {path: ':page', loadComponent: () => import('./pages/help/help.component').then(m => m.HelpComponent)},
];
