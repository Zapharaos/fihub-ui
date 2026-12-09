import {countryName} from '@shared/utils/country';

/** Group keys of the portfolio series / allocation. */
export type PortfolioGroup = 'total' | 'asset' | 'account' | 'broker' | 'asset_class' | 'currency' | 'country';

/** Special keys of the API groups. */
export const CASH_GROUP_KEY = 'cash';
export const NO_COUNTRY_GROUP_KEY = 'none';

/** Flag emoji of an ISO 3166-1 alpha-2 code ("FR" -> 🇫🇷), '' when invalid. */
export function flagEmoji(code: string | null | undefined): string {
  if (!code || !/^[A-Za-z]{2}$/.test(code)) {
    return '';
  }
  return String.fromCodePoint(...[...code.toUpperCase()].map(c => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/**
 * Display label of a group of the portfolio series / allocation, translated:
 *  - total, the cash group and the asset classes through the i18n keys;
 *  - countries: flag + localized name (Intl.DisplayNames), "none" -> crypto / without country;
 *  - accounts, assets, currencies: the API label.
 */
export function portfolioGroupLabel(group: string, key: string | undefined, label: string | undefined,
                                    translate: (key: string) => string, lang: string): string {
  const t = (k: string, fallback: string) => {
    const v = translate(k);
    return v && v !== k ? v : fallback;
  };
  if (group === 'total') {
    return t('dashboard.value.total', 'Total');
  }
  if (key === CASH_GROUP_KEY && group !== 'currency' && group !== 'account' && group !== 'asset') {
    return t('assets.types.cash', key);
  }
  if (group === 'asset_class' && key) {
    return t(`assets.types.${key}`, label || key);
  }
  if (group === 'country' && key) {
    if (key === NO_COUNTRY_GROUP_KEY) {
      return t('dashboard.group.no-country', key);
    }
    const name = countryName(key, lang) || key;
    const flag = flagEmoji(key);
    return flag ? `${flag} ${name}` : name;
  }
  return label || key || '';
}
