import {Component} from '@angular/core';
import {RouterLink} from '@angular/router';
import {TranslatePipe} from '@ngx-translate/core';
import {Button} from 'primeng/button';

/** Top bar of the public pages (landing, privacy, terms). */
@Component({
  selector: 'app-public-header',
  imports: [RouterLink, TranslatePipe, Button],
  template: `
    <header class="flex items-center gap-3 pb-6">
      <a routerLink="/" aria-label="Fihub"><img src="assets/svg/logo-initial.svg" alt="Fihub" class="h-8 w-auto" /></a>
      <a [href]="repoUrl" target="_blank" rel="noopener" aria-label="GitHub"
         class="ml-auto w-9 h-9 flex items-center justify-center rounded-lg text-surface-500 hover:bg-surface-100 dark:hover:bg-surface-800/50">
        <i class="pi pi-github"></i>
      </a>
      <p-button [routerLink]="'/auth'" size="small" label="{{ 'actions.sign-in' | translate }}" />
    </header>
  `,
})
export class PublicHeaderComponent {
  protected readonly repoUrl = 'https://github.com/Zapharaos/fihub-backend';
}
