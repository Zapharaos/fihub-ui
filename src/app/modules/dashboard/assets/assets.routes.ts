import {Routes} from "@angular/router";
import {AssetDetailComponent} from "@modules/dashboard/assets/pages/detail/detail.component";

export const routes: Routes = [
  {
    path: ':id',
    component: AssetDetailComponent,
  },
];
