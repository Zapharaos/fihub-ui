import frI18n from '../../../assets/i18n/fr.json';
import enI18n from '../../../assets/i18n/en.json';
import esI18n from '../../../assets/i18n/es.json';
import itI18n from '../../../assets/i18n/it.json';
import arI18n from '../../../assets/i18n/ar.json';
import zhI18n from '../../../assets/i18n/zh.json';
import koI18n from '../../../assets/i18n/ko.json';
import ruI18n from '../../../assets/i18n/ru.json';
import hiI18n from '../../../assets/i18n/hi.json';
import swI18n from '../../../assets/i18n/sw.json';
import {HELP_CHAPTERS, HELP_LANGUAGES, LEGACY_HELP_SLUGS, helpAssetUrl, rewriteHelpLink} from './help-chapters';

describe('rewriteHelpLink', () => {
  it('maps chapter files to in-app routes', () => {
    expect(rewriteHelpLink('05-transactions.md')).toBe('/help/transactions');
    expect(rewriteHelpLink('./06-imports.md#formats')).toBe('/help/imports#formats');
  });

  it('sends excluded chapters to the summary', () => {
    expect(rewriteHelpLink('14-local-development.md')).toBe('/help/contents');
  });

  it('leaves external and anchor links untouched', () => {
    expect(rewriteHelpLink('https://example.com/a.md')).toBe('https://example.com/a.md');
    expect(rewriteHelpLink('#section')).toBe('#section');
  });

  it('does not expose the local development chapter', () => {
    expect(HELP_CHAPTERS.some(c => c.file.includes('local-development'))).toBe(false);
  });
});

describe('helpAssetUrl', () => {
  it('serves English from the root folder', () => {
    expect(helpAssetUrl('README.md', 'en')).toBe('/assets/user-guide/README.md');
  });

  it('serves French from its subfolder', () => {
    expect(helpAssetUrl('05-transactions.md', 'fr')).toBe('/assets/user-guide/fr/05-transactions.md');
    expect(helpAssetUrl('05-transactions.md', 'fr-FR')).toBe('/assets/user-guide/fr/05-transactions.md');
  });

  it('falls back to English for languages without a guide', () => {
    expect(helpAssetUrl('README.md', 'es')).toBe('/assets/user-guide/README.md');
    expect(helpAssetUrl('README.md', undefined)).toBe('/assets/user-guide/README.md');
  });

  it('lists English first as the fallback', () => {
    expect(HELP_LANGUAGES[0]).toBe('en');
  });
});

describe('chapter titles', () => {
  const files: Record<string, {help: {chapters?: Record<string, string>}}> = {
    fr: frI18n, en: enI18n, es: esI18n, it: itI18n, ar: arI18n, zh: zhI18n, ko: koI18n, ru: ruI18n, hi: hiI18n, sw: swI18n,
  };

  it.each(Object.keys(files))('are translated in %s', lang => {
    const i18n = files[lang];
    for (const chapter of HELP_CHAPTERS) {
      expect(chapter.titleKey).toBe(`help.chapters.${chapter.slug}`);
      expect(i18n.help.chapters?.[chapter.slug]).toBeTruthy();
    }
  });
});

describe('LEGACY_HELP_SLUGS', () => {
  it('redirects every old French slug to an existing chapter', () => {
    for (const slug of Object.values(LEGACY_HELP_SLUGS)) {
      expect(HELP_CHAPTERS.some(c => c.slug === slug)).toBe(true);
    }
  });
});
