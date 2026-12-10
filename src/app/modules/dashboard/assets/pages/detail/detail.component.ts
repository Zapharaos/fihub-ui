import {BackLinkDirective} from "@shared/directives/back-link.directive";
import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {AuthService} from '@core/services/auth.service';
import {EntityAvatarComponent} from '@shared/components/entity-avatar/entity-avatar.component';
import {isLogoUrl} from '@shared/utils/avatar';
import {countryName} from '@shared/utils/country';
import {flagEmoji} from '@shared/utils/portfolio-groups';
import {FormBuilder, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {DatePicker} from 'primeng/datepicker';
import {InputText} from 'primeng/inputtext';
import {Message} from 'primeng/message';
import {SelectButton} from 'primeng/selectbutton';
import {TableModule} from 'primeng/table';
import {Tag} from 'primeng/tag';
import {FormsModule} from '@angular/forms';
import {catchError, finalize, forkJoin, of} from 'rxjs';
import {AssetsService, ModelsAsset, ModelsAssetPrice, ModelsPortfolioAssetPosition, PortfolioService} from '@core/api';
import {LineChartComponent} from '@shared/components/charts/line-chart.component';
import {ListSkeletonComponent} from '@shared/components/list-skeleton/list-skeleton.component';
import {DecimalAmountPipe} from '@shared/pipes/decimal-amount.pipe';
import {MoneyPipe} from '@shared/pipes/money.pipe';
import {UtcDatePipe} from '@shared/pipes/utc-date.pipe';
import {NotificationService} from '@shared/services/notification.service';
import {toIsoDay} from '@shared/utils/date';
import {normalizeDecimal} from '@shared/utils/decimal';
import {handleErrors, ResponseError} from '@shared/utils/errors';
import {LineInput, num} from '@shared/utils/portfolio-charts';
import {PortfolioPeriod, periodStartDay, signClass} from '@shared/utils/portfolio';
import {decimalValidator} from '@shared/validators/decimal';

import {AssetAliasService} from "@shared/services/asset-alias.service";
const PRICE_PERIODS: PortfolioPeriod[] = ['1M', '3M', 'YTD', '1Y', '3Y', 'ALL'];

/** Start of the price history of a period. "ALL" asks for the whole history the API serves (30 years). */
function priceStartDay(period: PortfolioPeriod): string | undefined {
  if (period !== 'ALL') {
    return periodStartDay(period);
  }
  const start = new Date();
  start.setFullYear(start.getFullYear() - 30);
  start.setDate(start.getDate() + 2);
  return toIsoDay(start);
}

/** Asset detail: price history, position, manual closes (manual price source) and provider refresh. */
@Component({
  selector: 'app-asset-detail',
  imports: [BackLinkDirective, 
    FormsModule, ReactiveFormsModule, RouterLink, TranslatePipe, Button, DatePicker, InputText, Message, SelectButton, TableModule, Tag,
    LineChartComponent, ListSkeletonComponent, DecimalAmountPipe, MoneyPipe, UtcDatePipe, EntityAvatarComponent,
  ],
  templateUrl: './detail.component.html',
})
export class AssetDetailComponent implements OnInit {
  protected readonly signClass = signClass;
  protected readonly today = new Date();

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly pricesLoading = signal(false);
  protected readonly refreshing = signal(false);
  protected readonly saving = signal(false);
  protected readonly asset = signal<ModelsAsset | undefined>(undefined);
  protected readonly prices = signal<ModelsAssetPrice[]>([]);
  protected readonly position = signal<ModelsPortfolioAssetPosition | undefined>(undefined);

  protected period: PortfolioPeriod = '1Y';
  protected periodOptions: {label: string; value: PortfolioPeriod}[] = [];

  protected readonly isManual = computed(() => this.asset()?.price_source === 'manual');
  protected readonly hasProvider = computed(() => {
    const source = this.asset()?.price_source;
    return !!source && source !== 'manual' && source !== 'none';
  });
  protected readonly dates = computed(() => this.prices().map(p => (p.date ?? '').slice(0, 10)));
  protected readonly lines = computed<LineInput[]>(() => [{
    key: 'close', label: this.asset()?.symbol ?? '', values: this.prices().map(p => num(p.close)),
  }]);
  protected readonly manualPrices = computed(() => this.prices().filter(p => p.source === 'manual').slice().reverse());

  readonly form: FormGroup;
  private id = '';

  /** Logo administration (admin.assets.update). */
  protected readonly canEditLogo = inject(AuthService).currentUserHasPermission('admin.assets.update');
  protected readonly logoEditing = signal(false);
  protected readonly logoSaving = signal(false);
  protected logoUrl = '';
  /** ISO 3166-1 alpha-2 country of the asset ('' clears it). */
  protected countryCode = '';
  protected readonly isLogoUrl = isLogoUrl;

  /** Custom name of the asset for the user (alias). */
  protected readonly aliases = inject(AssetAliasService);
  protected readonly aliasEditing = signal(false);
  protected readonly aliasSaving = signal(false);
  protected aliasDraft = '';
  protected readonly aliasMaxLength = 100;

  constructor(
    fb: FormBuilder,
    private route: ActivatedRoute,
    private assetsService: AssetsService,
    private portfolioService: PortfolioService,
    private notificationService: NotificationService,
    protected translateService: TranslateService,
  ) {
    this.form = fb.group({
      date: [new Date() as Date | null, Validators.required],
      close: ['', [Validators.required, decimalValidator()]],
    });
  }

  protected get locale(): string {
    return this.translateService.getCurrentLang() || 'en';
  }

  ngOnInit(): void {
    this.periodOptions = PRICE_PERIODS.map(value => ({value, label: this.translateService.instant(`dashboard.periods.${value}`)}));
    this.route.paramMap.subscribe(params => {
      this.id = params.get('id') ?? '';
      this.load();
    });
  }

  protected load(): void {
    this.loading.set(true);
    this.failed.set(false);
    forkJoin({
      asset: this.assetsService.getAsset(this.id),
      prices: this.assetsService.getAssetPrices(this.id, priceStartDay(this.period)).pipe(catchError(() => of([] as ModelsAssetPrice[]))),
      position: this.portfolioService.getPortfolioAssetPosition(this.id).pipe(catchError(() => of(undefined))),
    }).subscribe({
      next: r => {
        this.asset.set(r.asset);
        this.prices.set(r.prices ?? []);
        this.position.set(r.position);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  protected onPeriodChange(period: PortfolioPeriod | null): void {
    if (!period) {
      return;
    }
    this.period = period;
    this.loadPrices();
  }

  private loadPrices(): void {
    this.pricesLoading.set(true);
    this.assetsService.getAssetPrices(this.id, priceStartDay(this.period)).pipe(finalize(() => this.pricesLoading.set(false))).subscribe({
      next: prices => this.prices.set(prices ?? []),
      error: () => this.prices.set([]),
    });
  }

  protected refresh(): void {
    this.refreshing.set(true);
    this.assetsService.refreshAssetPrices(this.id).pipe(finalize(() => this.refreshing.set(false))).subscribe({
      next: () => this.notificationService.showToastSuccess('assets.detail.refresh-queued'),
      error: (error: ResponseError) => handleErrors(error, this.notificationService),
    });
  }

  protected saveManualPrice(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.value;
    this.saving.set(true);
    this.assetsService.setAssetManualPrice(this.id, {date: toIsoDay(value.date), close: normalizeDecimal(value.close) ?? value.close})
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.notificationService.showToastSuccess('assets.detail.manual.saved');
          this.form.patchValue({close: ''});
          this.form.markAsUntouched();
          this.loadPrices();
        },
        error: (error: ResponseError) => handleErrors(error, this.notificationService, () => {
          this.notificationService.showToastError('assets.detail.manual.error', undefined, 'http.400.summary');
        }),
      });
  }

  protected deleteManualPrice(price: ModelsAssetPrice): void {
    const day = (price.date ?? '').slice(0, 10);
    this.assetsService.deleteAssetManualPrice(this.id, day).subscribe({
      next: () => this.loadPrices(),
      error: (error: ResponseError) => handleErrors(error, this.notificationService),
    });
  }

  protected editLogo(): void {
    this.logoUrl = this.asset()?.logo_url ?? '';
    this.countryCode = this.asset()?.country ?? '';
    this.logoEditing.set(true);
  }

  /** Whether a country input is empty or an ISO 3166-1 alpha-2 code. */
  protected isCountry(value: string): boolean {
    return /^([A-Za-z]{2})?$/.test(value.trim());
  }

  /** Flag and localized name of a country code. */
  protected countryLabel(code: string): string {
    const name = countryName(code, this.translateService.getCurrentLang() || 'en');
    return `${flagEmoji(code)} ${name}`.trim();
  }

  /**
   * Saves the logo (https URL; `clear` removes it, empty keeps it) and the country ('' clears it); the other
   * fields are sent unchanged.
   */
  protected saveLogo(clear = false): void {
    const asset = this.asset();
    const url = clear ? '' : this.logoUrl.trim();
    const country = this.countryCode.trim().toUpperCase();
    if (!asset || (url && !isLogoUrl(url)) || !this.isCountry(country)) {
      return;
    }
    this.logoSaving.set(true);
    this.assetsService.updateAsset(this.id, {
      symbol: asset.symbol, name: asset.name, isin: asset.isin, exchange: asset.exchange, quote_currency: asset.quote_currency,
      type: asset.type, price_source: asset.price_source, price_source_id: asset.price_source_id,
      logo_url: clear || url ? url : undefined, country,
    }).pipe(finalize(() => this.logoSaving.set(false))).subscribe({
      next: updated => {
        this.asset.set({...asset, ...updated, logo_url: updated.logo_url ?? (url || undefined), country: updated.country ?? (country || undefined)});
        this.logoEditing.set(false);
        this.notificationService.showToastSuccess(clear ? 'assets.logo.cleared' : 'assets.logo.saved');
      },
      error: (error: ResponseError) => handleErrors(error, this.notificationService),
    });
  }

  protected editAlias(): void {
    this.aliasDraft = this.aliases.alias(this.asset()?.id) ?? '';
    this.aliasEditing.set(true);
  }

  /** Saves the custom name (empty: removed). */
  protected saveAlias(clear = false): void {
    const asset = this.asset();
    if (!asset) {
      return;
    }
    this.aliasSaving.set(true);
    this.aliases.set(asset, clear ? '' : this.aliasDraft).pipe(finalize(() => this.aliasSaving.set(false))).subscribe({
      next: response => {
        this.aliasEditing.set(false);
        this.notificationService.showToastSuccess(response.alias ? 'assets.alias.saved' : 'assets.alias.cleared');
      },
      error: (error: ResponseError) => handleErrors(error, this.notificationService),
    });
  }
}
