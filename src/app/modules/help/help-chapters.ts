export interface HelpChapter {
  /** URL slug used in /aide/:page */
  slug: string;
  /** Markdown file name in assets/user-guide */
  file: string;
  /** ngx-translate key of the chapter title */
  titleKey: string;
}

/** End-user chapters of docs/user-guide (local development and administration chapters excluded). */
export const HELP_CHAPTERS: HelpChapter[] = [
  {slug: 'sommaire', file: 'README.md', titleKey: 'help.chapters.sommaire'},
  {slug: 'premiers-pas', file: '01-premiers-pas.md', titleKey: 'help.chapters.premiers-pas'},
  {slug: 'navigation', file: '02-navigation.md', titleKey: 'help.chapters.navigation'},
  {slug: 'tableau-de-bord', file: '03-tableau-de-bord.md', titleKey: 'help.chapters.tableau-de-bord'},
  {slug: 'comptes-et-courtiers', file: '04-comptes-et-courtiers.md', titleKey: 'help.chapters.comptes-et-courtiers'},
  {slug: 'connexions-bancaires', file: '04b-connexions-bancaires.md', titleKey: 'help.chapters.connexions-bancaires'},
  {slug: 'transactions', file: '05-transactions.md', titleKey: 'help.chapters.transactions'},
  {slug: 'imports', file: '06-imports.md', titleKey: 'help.chapters.imports'},
  {slug: 'synchronisation', file: '07-synchronisation.md', titleKey: 'help.chapters.synchronisation'},
  {slug: 'actifs', file: '08-actifs.md', titleKey: 'help.chapters.actifs'},
  {slug: 'analyse', file: '09-analyse.md', titleKey: 'help.chapters.analyse'},
  {slug: 'fiscalite', file: '10-fiscalite.md', titleKey: 'help.chapters.fiscalite'},
  {slug: 'profil-parametres-notifications', file: '11-profil-parametres-notifications.md', titleKey: 'help.chapters.profil-parametres-notifications'},
  {slug: 'faq-depannage', file: '13-faq-depannage.md', titleKey: 'help.chapters.faq-depannage'},
];

/** Languages with a translated user guide; the first one is the fallback (root folder). */
export const HELP_LANGUAGES = ['fr', 'en'] as const;

/** Resolves the asset URL of a chapter for the given UI language, falling back to French. */
export function helpAssetUrl(file: string, lang: string | null | undefined): string {
  const code = (lang ?? '').toLowerCase().split(/[-_]/)[0];
  const supported = (HELP_LANGUAGES as readonly string[]).includes(code) && code !== HELP_LANGUAGES[0];
  return `/assets/user-guide/${supported ? code + '/' : ''}${file}`;
}

export const HELP_BASE_ROUTE = '/aide';

/**
 * Rewrites relative links to chapter markdown files (e.g. `05-transactions.md#filtres`)
 * into in-app routes (`/aide/transactions#filtres`). Links to unknown/excluded chapters
 * are pointed to the summary page.
 */
export function rewriteHelpLink(href: string): string {
  const match = /^(?:\.\/)?([\w-]+\.md)(#.*)?$/.exec(href);
  if (!match) {
    return href;
  }
  const chapter = HELP_CHAPTERS.find(c => c.file === match[1]);
  return `${HELP_BASE_ROUTE}/${chapter ? chapter.slug : HELP_CHAPTERS[0].slug}${match[2] ?? ''}`;
}
