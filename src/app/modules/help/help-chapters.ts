export interface HelpChapter {
  /** URL slug used in /help/:page */
  slug: string;
  /** Markdown file name in assets/user-guide */
  file: string;
  /** ngx-translate key of the chapter title */
  titleKey: string;
}

/** End-user chapters of docs/user-guide (local development and administration chapters excluded). */
export const HELP_CHAPTERS: HelpChapter[] = [
  {slug: 'contents', file: 'README.md', titleKey: 'help.chapters.contents'},
  {slug: 'getting-started', file: '01-getting-started.md', titleKey: 'help.chapters.getting-started'},
  {slug: 'navigation', file: '02-navigation.md', titleKey: 'help.chapters.navigation'},
  {slug: 'dashboard', file: '03-dashboard.md', titleKey: 'help.chapters.dashboard'},
  {slug: 'accounts-and-brokers', file: '04-accounts-and-brokers.md', titleKey: 'help.chapters.accounts-and-brokers'},
  {slug: 'bank-connections', file: '04b-bank-connections.md', titleKey: 'help.chapters.bank-connections'},
  {slug: 'transactions', file: '05-transactions.md', titleKey: 'help.chapters.transactions'},
  {slug: 'imports', file: '06-imports.md', titleKey: 'help.chapters.imports'},
  {slug: 'sync', file: '07-sync.md', titleKey: 'help.chapters.sync'},
  {slug: 'assets', file: '08-assets.md', titleKey: 'help.chapters.assets'},
  {slug: 'analysis', file: '09-analysis.md', titleKey: 'help.chapters.analysis'},
  {slug: 'taxes', file: '10-taxes.md', titleKey: 'help.chapters.taxes'},
  {slug: 'profile-settings-notifications', file: '11-profile-settings-notifications.md', titleKey: 'help.chapters.profile-settings-notifications'},
  {slug: 'faq-troubleshooting', file: '13-faq-troubleshooting.md', titleKey: 'help.chapters.faq-troubleshooting'},
];

/** Languages with a translated user guide; the first one is the fallback (root folder). */
export const HELP_LANGUAGES = ['en', 'fr'] as const;

/** Resolves the asset URL of a chapter for the given UI language, falling back to English. */
export function helpAssetUrl(file: string, lang: string | null | undefined): string {
  const code = (lang ?? '').toLowerCase().split(/[-_]/)[0];
  const supported = (HELP_LANGUAGES as readonly string[]).includes(code) && code !== HELP_LANGUAGES[0];
  return `/assets/user-guide/${supported ? code + '/' : ''}${file}`;
}

export const HELP_BASE_ROUTE = '/help';

/**
 * Rewrites relative links to chapter markdown files (e.g. `05-transactions.md#filters`)
 * into in-app routes (`/help/transactions#filters`). Links to unknown/excluded chapters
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

/** Old French slugs of /aide/:page, kept so existing links redirect to /help/:page. */
export const LEGACY_HELP_SLUGS: Record<string, string> = {
  'sommaire': 'contents',
  'premiers-pas': 'getting-started',
  'tableau-de-bord': 'dashboard',
  'comptes-et-courtiers': 'accounts-and-brokers',
  'connexions-bancaires': 'bank-connections',
  'synchronisation': 'sync',
  'actifs': 'assets',
  'analyse': 'analysis',
  'fiscalite': 'taxes',
  'profil-parametres-notifications': 'profile-settings-notifications',
  'faq-depannage': 'faq-troubleshooting',
};
