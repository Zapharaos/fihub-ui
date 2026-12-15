import {Component, input} from '@angular/core';
import {RouterLink} from '@angular/router';
import {TranslatePipe} from '@ngx-translate/core';

/** Header of the pages opened from the Security tab: back link, title and description */
@Component({
  selector: 'app-security-page-header',
  imports: [RouterLink, TranslatePipe],
  template: `
    <div class="flex flex-col gap-3">
      <a routerLink="/profile/security"
         class="inline-flex items-center gap-1.5 self-start text-sm text-surface-500 dark:text-surface-400 hover:text-surface-800 dark:hover:text-surface-200 no-underline">
        <i class="pi pi-arrow-left text-xs"></i>{{ 'profile.tabs.security' | translate }}
      </a>
      <div class="flex flex-col gap-0.5">
        <h2 class="text-lg font-semibold m-0">{{ title() | translate }}</h2>
        <p class="text-sm text-surface-500 dark:text-surface-400 m-0">{{ description() | translate }}</p>
      </div>
    </div>
  `,
})
export class SecurityPageHeaderComponent {
  readonly title = input.required<string>();
  readonly description = input.required<string>();
}
