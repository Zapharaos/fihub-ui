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
    expect(args[16]).toBeUndefined(); // search
    expect(args[17]).toBe('-date'); // sort
  });

  it('should switch the allocation group from the menu and show country flags', () => {
    const portfolioService = {
      getPortfolioAllocation: jest.fn().mockReturnValue(of({group_by: 'country', total: '100', items: [
        {key: 'FR', label: 'FR', weight: '60', value: '60'}, {key: 'none', label: 'none', weight: '40', value: '40'},
      ]})),
    };
    const translateService = {instant: jest.fn((k: string) => k), getCurrentLang: () => 'en', onLangChange: of()};
    const component = TestBed.runInInjectionContext(() =>
      new OverviewComponent({} as never, {} as never, portfolioService as never, translateService as never));
    const c = component as unknown as {
      buildOptions: () => void; allocationGroupItems: {id: string; icon: string; command: () => void}[];
      allocationGroup: string; allocationItems: () => {label: string; image: string | null; value: string}[];
    };
    c.buildOptions();
    expect(c.allocationGroupItems.map(i => i.id)).toEqual(['asset_class', 'account', 'broker', 'country', 'currency', 'asset']);
    expect(c.allocationGroupItems[0].icon).toBe('pi pi-check');

    c.allocationGroupItems[3].command();
    expect(c.allocationGroup).toBe('country');
    expect(c.allocationGroupItems[3].icon).toBe('pi pi-check');
    expect(portfolioService.getPortfolioAllocation.mock.lastCall[3]).toBe('country');
    const items = c.allocationItems();
    expect(items[0].image).toBe('https://flagcdn.com/20x15/fr.png');
    expect(items[0].label).not.toMatch(/^\p{Regional_Indicator}/u);
    expect(items[0].value).toBe('60');
    expect(items[1].image).toBeNull();
  });
});
