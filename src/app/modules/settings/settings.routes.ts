import {Routes} from "@angular/router";
import {SettingsComponent} from "@modules/settings/pages/settings/settings.component";

export const routes: Routes = [
  {path: '', pathMatch: 'full', component: SettingsComponent},
  {
    path: 'notifications',
    loadComponent: () => import('./pages/notification-settings/notification-settings.component').then(m => m.NotificationSettingsComponent),
  },
  {path: 'bank', redirectTo: '/profile/bank'},
  // Account and security moved to the profile page (old URLs kept as redirects).
  {path: 'account', redirectTo: '/profile/account'},
  {path: 'security/password', redirectTo: '/profile/security'},
];
