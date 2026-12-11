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
import {HELP_CHAPTERS, HELP_LANGUAGES, helpAssetUrl, rewriteHelpLink} from './help-chapters';

describe('rewriteHelpLink', () => {
  it('maps chapter files to in-app routes', () => {
    expect(rewriteHelpLink('05-transactions.md')).toBe('/aide/transactions');
    expect(rewriteHelpLink('./06-imports.md#formats')).toBe('/aide/imports#formats');
  });

  it('sends excluded chapters to the summary', () => {
    expect(rewriteHelpLink('14-developpement-local.md')).toBe('/aide/sommaire');
  });

  it('leaves external and anchor links untouched', () => {
    expect(rewriteHelpLink('https://example.com/a.md')).toBe('https://example.com/a.md');
    expect(rewriteHelpLink('#section')).toBe('#section');
  });

  it('does not expose the local development chapter', () => {
    expect(HELP_CHAPTERS.some(c => c.file.includes('developpement'))).toBe(false);
  });
});

describe('helpAssetUrl', () => {
  it('serves French from the root folder', () => {
    expect(helpAssetUrl('README.md', 'fr')).toBe('/assets/user-guide/README.md');
  });

  it('serves English from its subfolder', () => {
    expect(helpAssetUrl('05-transactions.md', 'en')).toBe('/assets/user-guide/en/05-transactions.md');
    expect(helpAssetUrl('05-transactions.md', 'en-US')).toBe('/assets/user-guide/en/05-transactions.md');
  });

  it('falls back to French for languages without a guide', () => {
    expect(helpAssetUrl('README.md', 'es')).toBe('/assets/user-guide/README.md');
    expect(helpAssetUrl('README.md', undefined)).toBe('/assets/user-guide/README.md');
  });

  it('lists French first as the fallback', () => {
    expect(HELP_LANGUAGES[0]).toBe('fr');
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
