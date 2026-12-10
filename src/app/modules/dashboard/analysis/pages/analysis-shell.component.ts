import {Component, DestroyRef, inject, OnInit} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router, RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';
import {TranslatePipe} from '@ngx-translate/core';
import {Message} from 'primeng/message';
import {MultiSelect} from 'primeng/multiselect';
import {AccountsService} from '@core/api';
import {AnalysisScopeService} from '../analysis-utils';

export const ANALYSIS_TABS = [
  {route: './', label: 'analysis.tabs.overview', icon: 'pi-chart-bar', exact: true},
  {route: 'positions', label: 'analysis.tabs.positions', icon: 'pi-list', exact: false},
  {route: 'risk', label: 'analysis.tabs.risk', icon: 'pi-bullseye', exact: false},
  {route: 'signals', label: 'analysis.tabs.signals', icon: 'pi-bell', exact: false},
  {route: 'rebalance', label: 'analysis.tabs.rebalance', icon: 'pi-sliders-h', exact: false},
  {route: 'settings', label: 'analysis.tabs.settings', icon: 'pi-cog', exact: false},
];

/**
 * Portfolio analysis: header, disclaimer, accounts scope (synced with the repeatable `account_id` query param,
 * same filter as `/portfolio/*`) and the tabs of the sub-pages.
 */
@Component({
  selector: 'app-analysis-shell',
  imports: [FormsModule, RouterLink, RouterLinkActive, RouterOutlet, TranslatePipe, Message, MultiSelect],
  template: `
    <div class="flex flex-col gap-6">
      <header class="flex flex-wrap items-end justify-between gap-3">
        <div class="flex flex-col gap-1">
          <h1 class="text-xl font-semibold tracking-tight m-0">{{ 'analysis.title' | translate }}</h1>
          <p class="text-sm text-surface-500 m-0">{{ 'analysis.subtitle' | translate }}</p>
        </div>
        <p-multiselect inputId="analysis-accounts" size="small" appendTo="body" [options]="scope.accounts()" optionLabel="name" optionValue="id"
                       [ngModel]="scope.accountIds()" (ngModelChange)="onAccountsChange($event)" [showClear]="true"
                       [placeholder]="'analysis.scope.all' | translate" [ariaLabel]="'analysis.scope.label' | translate" styleClass="min-w-60" />
      </header>

      <p-message severity="warn" icon="pi pi-exclamation-triangle">{{ 'analysis.disclaimer' | translate }}</p-message>

      <nav class="flex flex-wrap gap-1 border-b border-surface-200 dark:border-surface-800" [attr.aria-label]="'analysis.title' | translate">
        @for (t of tabs; track t.route) {
          <a [routerLink]="t.route" queryParamsHandling="preserve" routerLinkActive="!border-primary-500 text-primary-600 dark:text-primary-400"
             [routerLinkActiveOptions]="{exact: t.exact}"
             class="px-3 py-2 text-sm border-b-2 border-transparent -mb-px inline-flex items-center gap-2 text-surface-600 dark:text-surface-300 hover:text-primary-500">
            <i class="pi text-xs" [class]="t.icon"></i>{{ t.label | translate }}
          </a>
        }
      </nav>

      <router-outlet />
    </div>
  `,
})
export class AnalysisShellComponent implements OnInit {
  protected readonly scope = inject(AnalysisScopeService);
  private readonly accountsService = inject(AccountsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly tabs = ANALYSIS_TABS;

  ngOnInit(): void {
    this.accountsService.listAccounts(false).subscribe({next: a => this.scope.accounts.set(a ?? []), error: () => this.scope.accounts.set([])});
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(q => {
      const ids = q.getAll('account_id');
      const current = this.scope.accountIds();
      if (ids.length !== current.length || ids.some((id, i) => id !== current[i])) {
        this.scope.accountIds.set(ids);
      }
    });
  }

  protected onAccountsChange(ids: string[] | null): void {
    this.router.navigate([], {relativeTo: this.route, queryParams: {account_id: ids?.length ? ids : null}, queryParamsHandling: 'merge'});
  }
}
