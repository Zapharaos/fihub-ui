import {ChangeDetectionStrategy, Component, computed, input, output} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {TranslatePipe} from '@ngx-translate/core';
import {MultiSelect} from 'primeng/multiselect';
import {DatePicker} from 'primeng/datepicker';
import {Button} from 'primeng/button';
import {InputText} from 'primeng/inputtext';
import {fromIsoDay, toIsoDay} from '@shared/utils/date';
import {SYNC_ERROR_CODES} from '@modules/dashboard/accounts/sync.utils';
import {hasSyncRunFilters, SYNC_PROVIDERS, SYNC_STATUSES, SYNC_TRIGGERS, SyncRunFilters} from '../utils/sync-runs';

export interface SyncAccountOption {
  id?: string;
  name?: string;
}

/** Filters toolbar of the sync runs lists (wraps on small screens, the search grows). */
@Component({
  selector: 'app-sync-runs-filters',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslatePipe, MultiSelect, DatePicker, Button, InputText],
  template: `
    <div class="flex flex-wrap items-center gap-2" role="search">
      @if (withSearch()) {
        <span class="relative flex-1 min-w-[14rem]">
          <i class="pi pi-search absolute left-3 top-1/2 -translate-y-1/2 text-surface-400 text-xs"></i>
          <input pInputText pSize="small" type="search" class="w-full !pl-9" [value]="filters().search ?? ''"
                 (change)="set('search', $any($event.target).value.trim() || undefined)"
                 [placeholder]="'sync.filters.search' | translate" [attr.aria-label]="'sync.filters.search' | translate" />
        </span>
      }
      @if (accounts().length) {
        <p-multiselect size="small" [options]="accounts()" optionLabel="name" optionValue="id" [filter]="true" [showToggleAll]="false"
                       [ngModel]="filters().accountIds" (ngModelChange)="set('accountIds', $event ?? [])" appendTo="body"
                       [placeholder]="'sync.filters.accounts' | translate" [maxSelectedLabels]="1"
                       [selectedItemsLabel]="'sync.filters.n-accounts' | translate" styleClass="w-44" />
      }
      <p-multiselect size="small" [options]="statuses" optionValue="value" optionLabel="label" [showToggleAll]="false"
                     [ngModel]="filters().statuses" (ngModelChange)="set('statuses', $event ?? [])" appendTo="body"
                     [placeholder]="'sync.filters.status' | translate" styleClass="w-36">
        <ng-template #item let-o>{{ o.label | translate }}</ng-template>
        <ng-template #selecteditems let-values>@if (values?.length) { {{ 'sync.filters.n-selected' | translate: {count: values.length} }} }</ng-template>
      </p-multiselect>
      <p-multiselect size="small" [options]="triggers" optionValue="value" optionLabel="label" [showToggleAll]="false"
                     [ngModel]="filters().triggers" (ngModelChange)="set('triggers', $event ?? [])" appendTo="body"
                     [placeholder]="'sync.filters.trigger' | translate" styleClass="w-36">
        <ng-template #item let-o>{{ o.label | translate }}</ng-template>
        <ng-template #selecteditems let-values>@if (values?.length) { {{ 'sync.filters.n-selected' | translate: {count: values.length} }} }</ng-template>
      </p-multiselect>
      @if (withProvider()) {
        <p-multiselect size="small" [options]="providers" optionValue="value" optionLabel="label" [showToggleAll]="false"
                       [ngModel]="filters().providers" (ngModelChange)="set('providers', $event ?? [])" appendTo="body"
                       [placeholder]="'sync.filters.provider' | translate" styleClass="w-36">
          <ng-template #item let-o>{{ o.label | translate }}</ng-template>
          <ng-template #selecteditems let-values>@if (values?.length) { {{ 'sync.filters.n-selected' | translate: {count: values.length} }} }</ng-template>
        </p-multiselect>
      }
      <p-multiselect size="small" [options]="errorCodes" optionValue="value" optionLabel="label" [showToggleAll]="false" [filter]="true"
                     [ngModel]="filters().errorCodes" (ngModelChange)="set('errorCodes', $event ?? [])" appendTo="body"
                     [placeholder]="'sync.filters.error' | translate" styleClass="w-40">
        <ng-template #item let-o>{{ o.label | translate }}</ng-template>
        <ng-template #selecteditems let-values>@if (values?.length) { {{ 'sync.filters.n-selected' | translate: {count: values.length} }} }</ng-template>
      </p-multiselect>
      <p-datepicker size="small" selectionMode="range" [ngModel]="range()" (ngModelChange)="onRange($event)" [readonlyInput]="true"
                    [showIcon]="true" [showButtonBar]="true" appendTo="body" [placeholder]="'sync.filters.period' | translate" styleClass="w-56" />
      @if (active()) {
        <p-button size="small" severity="secondary" [text]="true" icon="pi pi-filter-slash" [label]="'sync.filters.clear' | translate" (click)="clear.emit()" />
      }
    </div>
  `,
})
export class SyncRunsFiltersComponent {
  readonly filters = input.required<SyncRunFilters>();
  readonly accounts = input<SyncAccountOption[]>([]);
  readonly withSearch = input(false);
  readonly withProvider = input(true);
  readonly filtersChange = output<SyncRunFilters>();
  readonly clear = output<void>();

  protected readonly statuses = SYNC_STATUSES.map(value => ({value, label: `accounts.sync.status.${value}`}));
  protected readonly triggers = SYNC_TRIGGERS.map(value => ({value, label: `accounts.sync.trigger.${value}`}));
  protected readonly providers = SYNC_PROVIDERS.map(value => ({value, label: `accounts.sync.providers.${value}`}));
  protected readonly errorCodes = SYNC_ERROR_CODES.map(value => ({value, label: `accounts.sync.errors.${value}`}));

  protected readonly active = computed(() => hasSyncRunFilters(this.filters()));
  protected readonly range = computed(() => {
    const from = fromIsoDay(this.filters().from);
    const to = fromIsoDay(this.filters().to);
    return from ? (to ? [from, to] : [from]) : null;
  });

  protected set<K extends keyof SyncRunFilters>(key: K, value: SyncRunFilters[K]): void {
    this.filtersChange.emit({...this.filters(), [key]: value, page: 1});
  }

  protected onRange(range: (Date | null)[] | null): void {
    const from = range?.[0] ?? null;
    const to = range?.[1] ?? null;
    if (from && !to) {
      return;
    }
    this.filtersChange.emit({...this.filters(), from: from ? toIsoDay(from) : undefined, to: to ? toIsoDay(to) : undefined, page: 1});
  }
}
