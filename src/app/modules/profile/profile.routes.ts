import {Routes} from "@angular/router";
import {ProfileLayoutComponent} from "@modules/profile/profile-layout.component";
import {AccountComponent} from "@modules/settings/pages/account/account.component";
import {SessionsComponent} from "@modules/profile/pages/sessions.component";
import {McpComponent} from "@modules/profile/pages/mcp.component";

export const routes: Routes = [
  {
    path: '',
    component: ProfileLayoutComponent,
    children: [
      {path: '', pathMatch: 'full', redirectTo: 'account'},
      {path: 'account', component: AccountComponent},
      {path: 'security', loadComponent: () => import('@modules/profile/pages/security/security.component').then(m => m.SecurityComponent)},
      {path: 'security/password', loadComponent: () => import('@modules/profile/pages/security/change-password.component').then(m => m.ChangePasswordComponent)},
      {path: 'security/email', loadComponent: () => import('@modules/profile/pages/security/change-email.component').then(m => m.ChangeEmailComponent)},
      {path: 'security/two-factor', loadComponent: () => import('@modules/profile/pages/security/two-factor-setup.component').then(m => m.TwoFactorSetupComponent)},
      {path: 'sessions', component: SessionsComponent},
      {path: 'mcp', component: McpComponent},
      {path: 'data', loadComponent: () => import('@modules/profile/pages/data.component').then(m => m.DataComponent)},
      {path: 'bank', loadComponent: () => import('@modules/profile/pages/bank.component').then(m => m.BankSettingsComponent)},
    ],
  },
];
