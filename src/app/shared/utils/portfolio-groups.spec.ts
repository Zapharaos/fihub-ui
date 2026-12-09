import {flagEmoji, portfolioGroupLabel} from './portfolio-groups';

describe('portfolio groups', () => {
  const dict: Record<string, string> = {
    'dashboard.value.total': 'Total', 'assets.types.cash': 'Liquidités', 'assets.types.stock': 'Action',
    'dashboard.group.no-country': 'Crypto / sans pays',
  };
  const t = (k: string) => dict[k] ?? k;

  it('should build flag emojis', () => {
    expect(flagEmoji('fr')).toBe('🇫🇷');
    expect(flagEmoji('FRA')).toBe('');
    expect(flagEmoji(undefined)).toBe('');
  });

  it('should translate the group labels', () => {
    expect(portfolioGroupLabel('total', 'total', 'total', t, 'fr')).toBe('Total');
    expect(portfolioGroupLabel('asset_class', 'stock', 'stock', t, 'fr')).toBe('Action');
    expect(portfolioGroupLabel('asset_class', 'cash', 'cash', t, 'fr')).toBe('Liquidités');
    expect(portfolioGroupLabel('country', 'cash', 'cash', t, 'fr')).toBe('Liquidités');
    expect(portfolioGroupLabel('country', 'none', 'none', t, 'fr')).toBe('Crypto / sans pays');
    expect(portfolioGroupLabel('country', 'FR', 'FR', t, 'fr')).toBe('🇫🇷 France');
    expect(portfolioGroupLabel('currency', 'USD', 'USD', t, 'fr')).toBe('USD');
    expect(portfolioGroupLabel('account', 'id', 'PEA', t, 'fr')).toBe('PEA');
  });
});
