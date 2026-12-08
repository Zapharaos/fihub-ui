import {TestBed} from '@angular/core/testing';
import {of} from 'rxjs';
import {OverviewComponent} from './overview.component';

describe('OverviewComponent', () => {
  it('should request the recent transactions sorted by date (sort, not search)', () => {
    const transactionsService = {getTransactions: jest.fn().mockReturnValue(of({items: [], total: 0}))};
    const empty = of({});
    const portfolioService = {
      getPortfolioStatus: jest.fn().mockReturnValue(of({pending: false})),
      getPortfolioPositions: jest.fn().mockReturnValue(empty),
      getPortfolioTopFlop: jest.fn().mockReturnValue(empty),
      getPortfolioIncome: jest.fn().mockReturnValue(empty),
      getPortfolioSeries: jest.fn().mockReturnValue(empty),
      getPortfolioAllocation: jest.fn().mockReturnValue(empty),
      getPortfolioPerformance: jest.fn().mockReturnValue(empty),
    };
    const translateService = {instant: jest.fn((k: string) => k), getCurrentLang: () => 'en', onLangChange: of()};
    const component = TestBed.runInInjectionContext(() =>
      new OverviewComponent({} as never, transactionsService as never, portfolioService as never, translateService as never));

    (component as unknown as { load: () => void }).load();

    const args = transactionsService.getTransactions.mock.calls[0];
    expect(args[14]).toBeUndefined(); // search
    expect(args[15]).toBe('-date'); // sort
  });
});
