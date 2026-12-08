import {COUNTRY_CENTROIDS, countryName, flagUrl} from './country';

describe('country utils', () => {
  it('should localize a country name from its code', () => {
    expect(countryName('fr', 'en')).toBe('France');
    expect(countryName('FR', 'fr')).toBe('France');
    expect(countryName(undefined, 'en')).toBe('');
  });

  it('should build a flag url only for a 2-letter code', () => {
    expect(flagUrl('FR')).toBe('https://flagcdn.com/40x30/fr.png');
    expect(flagUrl('US', '20x15')).toBe('https://flagcdn.com/20x15/us.png');
    expect(flagUrl('')).toBeNull();
    expect(flagUrl('USA')).toBeNull();
  });

  it('should know the centroid of common countries', () => {
    expect(COUNTRY_CENTROIDS['FR']).toBeDefined();
  });
});
