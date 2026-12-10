export interface HelpChapter {
  /** URL slug used in /aide/:page */
  slug: string;
  /** Markdown file name in assets/user-guide */
  file: string;
  title: string;
}

/** End-user chapters of docs/user-guide (local development chapter excluded). */
export const HELP_CHAPTERS: HelpChapter[] = [
  {slug: 'sommaire', file: 'README.md', title: 'Sommaire'},
  {slug: 'premiers-pas', file: '01-premiers-pas.md', title: 'Premiers pas'},
  {slug: 'navigation', file: '02-navigation.md', title: "Se repérer dans l'application"},
  {slug: 'tableau-de-bord', file: '03-tableau-de-bord.md', title: 'Tableau de bord'},
  {slug: 'comptes-et-courtiers', file: '04-comptes-et-courtiers.md', title: 'Comptes et courtiers'},
  {slug: 'transactions', file: '05-transactions.md', title: 'Transactions'},
  {slug: 'imports', file: '06-imports.md', title: 'Imports de fichiers'},
  {slug: 'synchronisation', file: '07-synchronisation.md', title: 'Synchronisation'},
  {slug: 'actifs', file: '08-actifs.md', title: 'Actifs'},
  {slug: 'analyse', file: '09-analyse.md', title: 'Analyse du portefeuille'},
  {slug: 'fiscalite', file: '10-fiscalite.md', title: 'Fiscalité'},
  {slug: 'profil-parametres-notifications', file: '11-profil-parametres-notifications.md', title: 'Profil, paramètres et notifications'},
  {slug: 'administration', file: '12-administration.md', title: 'Administration'},
  {slug: 'faq-depannage', file: '13-faq-depannage.md', title: 'FAQ et dépannage'},
];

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
