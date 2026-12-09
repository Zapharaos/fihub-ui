import {Component, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {TranslatePipe} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {Message} from 'primeng/message';
import {ProgressBar} from 'primeng/progressbar';
import {Select} from 'primeng/select';
import {TableModule} from 'primeng/table';
import {Tag} from 'primeng/tag';
import {ModelsPortfolioTaxReport, PortfolioService} from '@core/api';
import {ListSkeletonComponent} from '@shared/components/list-skeleton/list-skeleton.component';
import {DecimalAmountPipe} from '@shared/pipes/decimal-amount.pipe';
import {MoneyPipe} from '@shared/pipes/money.pipe';
import {UtcDatePipe} from '@shared/pipes/utc-date.pipe';
import {accountTypeLabel} from '@shared/utils/accounts';
import {ceilingProgress, signClass} from '@shared/utils/portfolio';

/** Tax years offered: the last 10 years, the previous one selected (the one being declared). */
export function taxYears(now = new Date(), count = 10): number[] {
  return Array.from({length: count}, (_, i) => now.getFullYear() - i);
}

/** Tax helper: crypto (2086), securities of the CTO (2074) and wrapper (PEA, life insurance, PER) milestones. */
@Component({
  selector: 'app-tax-report',
  imports: [FormsModule, RouterLink, TranslatePipe, Button, Message, ProgressBar, Select, TableModule, Tag, ListSkeletonComponent, DecimalAmountPipe, MoneyPipe, UtcDatePipe],
  templateUrl: './report.component.html',
})
export class TaxReportComponent implements OnInit {
  protected readonly signClass = signClass;
  protected readonly ceilingProgress = ceilingProgress;
  protected readonly accountTypeLabel = accountTypeLabel;
  protected readonly years = taxYears();

  protected year = new Date().getFullYear() - 1;
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly report = signal<ModelsPortfolioTaxReport | undefined>(undefined);

  constructor(private portfolioService: PortfolioService) {}

  ngOnInit(): void {
    this.load();
  }

  protected onYearChange(year: number): void {
    this.year = year;
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.failed.set(false);
    this.portfolioService.getPortfolioTaxReport(this.year).subscribe({
      next: r => {
        this.report.set(r);
        this.loading.set(false);
      },
      error: () => {
        this.report.set(undefined);
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }
}
