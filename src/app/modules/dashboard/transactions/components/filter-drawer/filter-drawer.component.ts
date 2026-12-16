import {Component, DestroyRef, computed, inject, input, model, OnInit, output} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {FormsModule} from '@angular/forms';
import {debounceTime, distinctUntilChanged, Subject, switchMap, catchError, of} from 'rxjs';
import {TranslatePipe} from '@ngx-translate/core';
import {Drawer} from 'primeng/drawer';
import {MultiSelect} from 'primeng/multiselect';
import {DatePicker} from 'primeng/datepicker';
import {InputText} from 'primeng/inputtext';
import {Button} from 'primeng/button';
import {AssetsService, ModelsAsset} from '@core/api';
import {EntityAvatarComponent} from '@shared/components/entity-avatar/entity-avatar.component';
import {AccountWithImage, BrokerWithImage} from '@shared/services/broker-image.service';
import {COMMON_CURRENCIES} from '@shared/utils/currency';
import {fromIsoDay, toIsoDay} from '@shared/utils/date';
import {TRANSACTION_TYPES, transactionTypeLabel} from '@shared/utils/transaction-types';
import {
  activeFilterCount,
  clearedFilters,
  DATE_PRESETS,
  DatePreset,
  datePresetRange,
  parseAmount,
  TRANSACTION_SOURCES,
  TransactionFilters
} from '../../utils/transaction-filters';

/** Right-side drawer of the transactions filters; every change is applied at once (and lands in the URL). */
@Component({
  selector: 'app-transaction-filter-drawer',
  imports: [FormsModule, TranslatePipe, Drawer, MultiSelect, DatePicker, InputText, Button, EntityAvatarComponent],
  templateUrl: './filter-drawer.component.html',
})
export class TransactionFilterDrawerComponent implements OnInit {
  private readonly assetsService = inject(AssetsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly visible = model(false);
  readonly filters = input.required<TransactionFilters>();
  readonly accounts = input<AccountWithImage[]>([]);
  readonly brokers = input<BrokerWithImage[]>([]);
  /** Assets already known (selected ones), merged into the options. */
  readonly knownAssets = input<ModelsAsset[]>([]);
  readonly filtersChange = output<TransactionFilters>();
  readonly assetsLoaded = output<ModelsAsset[]>();

  protected readonly types = TRANSACTION_TYPES.map(value => ({value, label: transactionTypeLabel(value)}));
  protected readonly sources = TRANSACTION_SOURCES.map(value => ({value, label: `transactions.sources.${value}`}));
  protected readonly presets = DATE_PRESETS;
  protected assetOptions: ModelsAsset[] = [];
  private readonly assetSearch$ = new Subject<string>();

  ngOnInit(): void {
    this.assetSearch$.pipe(
      debounceTime(250),
      distinctUntilChanged(),
      switchMap(q => this.assetsService.listAssets(q || undefined, undefined, 1, 50).pipe(catchError(() => of({items: []})))),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(page => {
      this.assetOptions = page.items ?? [];
      this.assetsLoaded.emit(this.assetOptions);
    });
    this.assetSearch$.next('');
  }

  protected get count(): number {
    return activeFilterCount(this.filters());
  }

  protected get accountOptions() {
    return this.accounts().map(a => ({id: a.id, name: a.name, broker: a.broker?.name, imageUrl: a.broker?.imageUrl, archived: a.archived}));
  }

  protected get currencyOptions(): string[] {
    return [...new Set([...COMMON_CURRENCIES, ...this.accounts().map(a => a.currency ?? '').filter(Boolean), ...this.filters().currencies])].sort();
  }

  /** Options = search results + selected assets (so the chips keep their labels). */
  protected get mergedAssets(): ModelsAsset[] {
    const byId = new Map<string, ModelsAsset>();
    [...this.knownAssets().filter(a => this.filters().assetIds.includes(a.id ?? '')), ...this.assetOptions]
      .forEach(a => a.id && byId.set(a.id, a));
    return [...byId.values()];
  }

  // computed, not getters: a new Date on every check makes the date pickers re-render endlessly (frozen page)
  protected readonly fromDate = computed(() => fromIsoDay(this.filters().from));
  protected readonly toDate = computed(() => fromIsoDay(this.filters().to));

  protected onAssetFilter(event: {filter?: string}): void {
    this.assetSearch$.next((event.filter ?? '').trim());
  }

  protected set<K extends keyof TransactionFilters>(key: K, value: TransactionFilters[K]): void {
    this.filtersChange.emit({...this.filters(), [key]: value, page: 1});
  }

  protected setList(key: 'accountIds' | 'brokerIds' | 'assetIds' | 'types' | 'sources' | 'currencies', value: string[] | null): void {
    this.set(key, (value ?? []) as never);
  }

  protected setDate(key: 'from' | 'to', value: Date | null): void {
    this.set(key, value ? toIsoDay(value) : undefined);
  }

  protected setAmount(key: 'minAmount' | 'maxAmount' | 'minQuantity' | 'maxQuantity', value: string): void {
    const amount = parseAmount(value);
    if (amount !== this.filters()[key]) {
      this.set(key, amount);
    }
  }

  protected applyPreset(preset: DatePreset): void {
    const range = datePresetRange(preset);
    this.filtersChange.emit({...this.filters(), from: range.from, to: range.to, page: 1});
  }

  protected isPreset(preset: DatePreset): boolean {
    const range = datePresetRange(preset);
    return this.filters().from === range.from && this.filters().to === range.to;
  }

  protected clear(): void {
    this.filtersChange.emit(clearedFilters(this.filters()));
  }
}
