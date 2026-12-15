import { computed, inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '@core/services/auth.service';
import { LanguageService } from '@shared/services/language.service';
import { ThemeService } from '@shared/services/theme.service';

import { Command, CommandGroup } from './command';

/**
 * Declarative catalog of every command-palette entry, plus a reactive `visible`
 * view filtered by each command's `when` predicate (permissions, current state).
 *
 * Labels reuse existing i18n keys (page titles), so adding a navigation entry
 * only means registering it here.
 */
@Injectable({ providedIn: 'root' })
export class CommandRegistryService {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly theme = inject(ThemeService);
  private readonly language = inject(LanguageService);

  private readonly all: readonly Command[] = this.build();

  /** Commands the current user may see, recomputed as permissions/state change. */
  readonly visible = computed(() => this.all.filter((c) => !c.when || c.when()));

  private build(): Command[] {
    const go = (path: string) => () => void this.router.navigate([path]);
    const can = (permission: string) => () => this.auth.currentUserHasPermission(permission);

    const nav = (
      id: string,
      group: CommandGroup,
      icon: string,
      labelKey: string,
      path: string,
      universalKeywords?: string,
      when?: () => boolean,
    ): Command => ({ id, group, icon, labelKey, universalKeywords, when, run: go(path) });

    const languages: Command[] = this.language.languages.map((lang) => ({
      id: `lang-${lang.code}`,
      group: 'actions' as const,
      icon: 'pi pi-language',
      label: lang.name,
      universalKeywords: `${lang.name} ${lang.code} language langue`,
      run: () => this.language.setLanguage(lang),
    }));

    const themeCmd = (mode: 'light' | 'dark' | 'system', icon: string): Command => ({
      id: `theme-${mode}`,
      group: 'actions',
      icon,
      labelKey: `settings.theme.${mode}`,
      universalKeywords: 'theme apparence appearance',
      when: () => this.theme.preference() !== mode,
      run: () => this.theme.set(mode),
    });

    return [
      // Navigation
      nav('dashboard', 'nav', 'pi pi-home', 'dashboard.title', '/dashboard'),
      nav('brokers', 'nav', 'pi pi-wallet', 'brokers.title', '/dashboard/brokers', 'broker courtier'),
      nav('transactions', 'nav', 'pi pi-book', 'transactions.title', '/dashboard/transactions', 'transaction'),
      nav('accounts', 'nav', 'pi pi-wallet', 'accounts.title', '/dashboard/accounts', 'account compte pea cto'),
      nav('tax', 'nav', 'pi pi-percentage', 'tax.title', '/dashboard/tax', 'tax impots fiscalite 2086 2074'),
      nav('notifications', 'nav', 'pi pi-bell', 'notifications.title', '/notifications'),

      // Account & settings
      nav('account', 'settings', 'pi pi-user', 'profile.tabs.account', '/profile/account', 'profile profil'),
      nav('security', 'settings', 'pi pi-lock', 'profile.tabs.security', '/profile/security', 'password mot de passe'),
      nav('sessions', 'settings', 'pi pi-desktop', 'profile.tabs.sessions', '/profile/sessions'),
      nav('mcp', 'settings', 'pi pi-key', 'profile.tabs.mcp', '/profile/mcp', 'mcp api token'),
      nav('settings', 'settings', 'pi pi-cog', 'settings.title', '/settings'),
      nav('bank', 'settings', 'pi pi-building-columns', 'bank.title', '/profile/bank', 'bank banque enable banking'),

      // Actions
      {
        id: 'logout',
        group: 'actions',
        icon: 'pi pi-sign-out',
        labelKey: 'actions.logout',
        universalKeywords: 'logout deconnexion sign out',
        run: () => this.auth.logout().subscribe(() => void this.router.navigate(['/'])),
      },
      themeCmd('light', 'pi pi-sun'),
      themeCmd('dark', 'pi pi-moon'),
      themeCmd('system', 'pi pi-desktop'),
      ...languages,

      // Administration (permission-gated)
      nav('admin-overview', 'admin', 'pi pi-shield', 'nav.group.administration', '/dashboard/admin', undefined, can('front.admin.overview')),
      nav('admin-brokers', 'admin', 'pi pi-wallet', 'admin.brokers.title', '/dashboard/admin/brokers', undefined, can('front.admin.brokers')),
      nav('admin-users', 'admin', 'pi pi-users', 'admin.users.title', '/dashboard/admin/users', undefined, can('front.admin.users')),
      nav('admin-roles', 'admin', 'pi pi-id-card', 'admin.roles.title', '/dashboard/admin/roles', undefined, can('front.admin.roles')),
      nav('admin-email', 'admin', 'pi pi-envelope', 'admin.email.title', '/dashboard/admin/email', undefined, can('admin.settings.read')),
    ];
  }
}
