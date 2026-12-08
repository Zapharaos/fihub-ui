/** Localized country name from an ISO 3166 alpha-2 code (e.g. "FR" -> "France"). */
export function countryName(code: string | undefined, lang: string): string {
  if (!code) {
    return '';
  }
  try {
    return new Intl.DisplayNames([lang], { type: 'region' }).of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

/** Flag image URL (flagcdn.com) — renders reliably across OSes, unlike emoji flags. */
export function flagUrl(code: string | undefined, size: '20x15' | '40x30' | '80x60' = '40x30'): string | null {
  if (!code || code.length !== 2) {
    return null;
  }
  return `https://flagcdn.com/${size}/${code.toLowerCase()}.png`;
}

/** Approximate [longitude, latitude] centroids for placing pins on a world map. */
export const COUNTRY_CENTROIDS: Readonly<Record<string, [number, number]>> = {
  FR: [2.2, 46.2],
  BE: [4.5, 50.6],
  CH: [8.2, 46.8],
  DE: [10.5, 51.2],
  ES: [-3.7, 40.4],
  IT: [12.6, 41.9],
  PT: [-8.2, 39.4],
  GB: [-1.5, 52.4],
  IE: [-8.2, 53.4],
  NL: [5.3, 52.1],
  LU: [6.1, 49.8],
  US: [-95.7, 37.1],
  CA: [-106.3, 56.1],
  MX: [-102.5, 23.6],
  BR: [-51.9, -14.2],
  AR: [-63.6, -38.4],
  MA: [-7.1, 31.8],
  DZ: [1.7, 28.0],
  TN: [9.5, 33.9],
  SN: [-14.5, 14.5],
  CI: [-5.5, 7.5],
  CM: [12.4, 7.4],
  ZA: [22.9, -30.6],
  EG: [30.8, 26.8],
  NG: [8.7, 9.1],
  RU: [105.3, 61.5],
  CN: [104.2, 35.9],
  JP: [138.3, 36.2],
  KR: [127.8, 35.9],
  IN: [78.9, 20.6],
  AU: [133.8, -25.3],
  NZ: [174.9, -40.9],
  AE: [53.8, 23.4],
  TR: [35.2, 39.0],
  SE: [18.6, 60.1],
  NO: [8.5, 60.5],
  DK: [9.5, 56.3],
  FI: [25.7, 61.9],
  PL: [19.1, 51.9],
  AT: [14.6, 47.5],
};
