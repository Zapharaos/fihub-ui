import {Routes} from "@angular/router";
import {AssetDetailComponent} from "@modules/dashboard/assets/pages/detail/detail.component";

import {AssetsListComponent} from "@modules/dashboard/assets/pages/list/list.component";

export const routes: Routes = [
  {
    path: '',
    component: AssetsListComponent,
  },
  {
    path: ':id',
    component: AssetDetailComponent,
  },
];
