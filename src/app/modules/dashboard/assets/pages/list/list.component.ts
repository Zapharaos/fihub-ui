import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {TranslatePipe} from '@ngx-translate/core';
import {TableModule} from 'primeng/table';
import {Tooltip} from 'primeng/tooltip';
import {InputText} from 'primeng/inputtext';
import {IconField} from 'primeng/iconfield';
import {InputIcon} from 'primeng/inputicon';
import {Button} from 'primeng/button';
import {ModelsPortfolioPosition, ModelsPortfolioPositions, PortfolioService} from '@core/api';
import {
  DashboardContentLayoutComponent
} from '@modules/dashboard/layouts/dashboard-content-layout/dashboard-content-layout.component';
import {ListSkeletonComponent} from '@shared/components/list-skeleton/list-skeleton.component';
import {DecimalAmountPipe} from '@shared/pipes/decimal-amount.pipe';
import {PercentValuePipe} from '@shared/pipes/percent-value.pipe';
import {MoneyPipe} from '@shared/pipes/money.pipe';
import {NotificationService} from '@shared/services/notification.service';
import {handleErrors} from '@shared/utils/errors';
import {signClass} from '@shared/utils/portfolio';
import {num} from '@shared/utils/portfolio-charts';

import {AssetNamePipe} from "@shared/pipes/asset-name.pipe";
import {AllocationDonutComponent} from "@modules/dashboard/pages/overview/allocation-donut.component";
import {allocationFrom, allocationTotal} from "@modules/dashboard/pages/overview/chart-utils";
import {AssetAliasService} from "@shared/services/asset-alias.service";
import {TranslateService} from "@ngx-translate/core";
import {TransactionExportDialogComponent} from "@modules/dashboard/transactions/components/export-dialog/export-dialog.component";
/** Every asset currently held, across all accounts, with the per-account breakdown (expandable rows). */
@Component({
  selector: 'app-assets-list',
  imports: [AllocationDonutComponent, AssetNamePipe, 
    FormsModule, RouterLink, TranslatePipe, TableModule, Tooltip, InputText, IconField, InputIcon, Button,
    DashboardContentLayoutComponent, ListSkeletonComponent, DecimalAmountPipe, PercentValuePipe, MoneyPipe,
    TransactionExportDialogComponent,
  ],
  templateUrl: './list.component.html',
})
export class AssetsListComponent implements OnInit {
  private readonly portfolioService = inject(PortfolioService);
  private readonly notificationService = inject(NotificationService);

  protected readonly signClass = signClass;
  protected readonly loading = signal(true);
  protected readonly data = signal<ModelsPortfolioPositions | undefined>(undefined);
  protected readonly search = signal('');
  protected expandedRows: Record<string, boolean> = {};

  /** Export dialog: selected rows (or the row of the menu), none = all. */
  selected: ModelsPortfolioPosition[] = [];
  exportVisible = false;
  exportIds: string[] = [];

  openExport(ids: string[]): void {
    this.exportIds = ids;
    this.exportVisible = true;
  }

  selectedIds(): string[] {
    return this.selected.map(p => p.asset_id ?? '');
  }

  protected readonly currency = computed(() => this.data()?.base_currency);
  protected readonly totals = computed(() => this.data()?.totals);
  private readonly aliasService = inject(AssetAliasService);
  private readonly translate = inject(TranslateService);
  protected readonly allocationTotal = allocationTotal;
  /** Unrealized gain in % of the cost basis (null when no cost). */
  protected readonly unrealizedPercent = computed(() => {
    const cost = parseFloat(this.totals()?.cost_basis ?? '');
    const pnl = parseFloat(this.totals()?.unrealized_pnl ?? '');
    return cost > 0 && isFinite(pnl) ? String((pnl / cost) * 100) : null;
  });
  /** Market value by asset (doughnut; the smallest ones are merged). */
  protected readonly assetAllocation = computed(() => allocationFrom((this.data()?.positions ?? []).map(p => ({
    id: p.asset_id ?? '', label: `${p.symbol ?? ''} · ${this.aliasService.name(p.asset_id, p.name)}`, value: p.market_value,
  }))));
  /** Market value by asset class (doughnut). */
  protected readonly classAllocation = computed(() => {
    const byClass = new Map<string, number>();
    for (const p of this.data()?.positions ?? []) {
      byClass.set(p.asset_type ?? 'other', (byClass.get(p.asset_type ?? 'other') ?? 0) + (parseFloat(p.market_value ?? '') || 0));
    }
    return allocationFrom([...byClass].map(([type, value]) => ({id: type, label: this.translate.instant(`assets.types.${type}`), value})));
  });
  /** Positions sorted by market value (largest first), filtered by symbol / name. */
  protected readonly positions = computed<ModelsPortfolioPosition[]>(() => {
    const term = this.search().trim().toLowerCase();
    return [...(this.data()?.positions ?? [])]
      .filter(p => !term || (p.symbol ?? '').toLowerCase().includes(term) || (p.name ?? '').toLowerCase().includes(term))
      .sort((a, b) => num(b.market_value) - num(a.market_value));
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.portfolioService.getPortfolioPositions().subscribe({
      next: data => {
        this.data.set(data);
        this.loading.set(false);
      },
      error: (error: Error) => {
        this.loading.set(false);
        handleErrors(error, this.notificationService);
      },
    });
  }

  toggle(position: ModelsPortfolioPosition): void {
    const id = position.asset_id!;
    this.expandedRows = {...this.expandedRows, [id]: !this.expandedRows[id]};
  }
}
