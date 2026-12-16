import {Component} from '@angular/core';
import {RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';
import {TranslatePipe} from '@ngx-translate/core';

@Component({
  selector: 'app-profile-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, TranslatePipe],
  template: `
    <div class="flex flex-col gap-8">
      <header class="flex flex-col gap-1">
        <h1 class="text-xl font-semibold tracking-tight m-0">{{ 'profile.title' | translate }}</h1>
        <p class="text-sm text-surface-500 dark:text-surface-400 m-0">{{ 'profile.subtitle' | translate }}</p>
      </header>

      <nav class="flex gap-1 border-b border-surface-200 dark:border-surface-800 -mb-px overflow-x-auto">
        @for (tab of tabs; track tab.path) {
          <a [routerLink]="tab.path"
             routerLinkActive="!border-primary-500 !text-primary-500 font-medium"
             class="px-4 py-2.5 text-sm border-b-2 border-transparent text-surface-500 dark:text-surface-400 hover:text-surface-800 dark:hover:text-surface-200 transition-colors whitespace-nowrap no-underline">
            {{ tab.label | translate }}
          </a>
        }
      </nav>

      <router-outlet />
    </div>
  `,
})
export class ProfileLayoutComponent {
  protected readonly tabs = [
    {path: 'account', label: 'profile.tabs.account'},
    {path: 'security', label: 'profile.tabs.security'},
    {path: 'sessions', label: 'profile.tabs.sessions'},
    {path: 'mcp', label: 'profile.tabs.mcp'},
    {path: 'bank', label: 'profile.tabs.bank'},
    {path: 'data', label: 'profile.tabs.data'},
  ];
}
