import {Routes} from "@angular/router";
import {ProfileLayoutComponent} from "@modules/profile/profile-layout.component";
import {AccountComponent} from "@modules/settings/pages/account/account.component";
import {PasswordComponent} from "@modules/settings/pages/password/password.component";
import {SessionsComponent} from "@modules/profile/pages/sessions.component";
import {McpComponent} from "@modules/profile/pages/mcp.component";

export const routes: Routes = [
  {
    path: '',
    component: ProfileLayoutComponent,
    children: [
      {path: '', pathMatch: 'full', redirectTo: 'account'},
      {path: 'account', component: AccountComponent},
      {path: 'security', component: PasswordComponent},
      {path: 'sessions', component: SessionsComponent},
      {path: 'mcp', component: McpComponent},
      {path: 'bank', loadComponent: () => import('@modules/profile/pages/bank.component').then(m => m.BankSettingsComponent)},
    ],
  },
];
