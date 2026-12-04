import {Routes} from "@angular/router";
import {HistoryComponent} from "@modules/dashboard/imports/pages/history/history.component";
import {WizardComponent} from "@modules/dashboard/imports/pages/wizard/wizard.component";

export const routes: Routes = [
  {
    path: '',
    component: HistoryComponent,
  },
  {
    path: 'new',
    component: WizardComponent,
  },
];
