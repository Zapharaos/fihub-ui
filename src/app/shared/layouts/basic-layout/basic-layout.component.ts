import {Component, inject, Input, signal} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';
import {Router, RouterLink, RouterLinkActive, RouterOutlet} from "@angular/router";
import {Drawer} from "primeng/drawer";
import {TranslatePipe} from "@ngx-translate/core";
import {LayoutGroup, LayoutItem, LayoutNav} from "@shared/models/layout-item";
import {CommandPaletteComponent} from "@shared/components/command-palette/command-palette.component";
import {BottomNavComponent} from "./bottom-nav.component";
import {CommandPaletteService} from "@core/search";
import {LanguageSelectorComponent} from "@shared/components/language-selector/language-selector.component";
import {ThemeSelectorComponent} from "@shared/components/theme-selector/theme-selector.component";
import {UserAvatarComponent} from "@shared/components/user-avatar/user-avatar.component";
import {InboxService} from "@shared/services/inbox.service";
import {AuthService} from "@core/services/auth.service";
import {BankConsentBannerComponent} from "@shared/components/bank-consent-banner/bank-consent-banner.component";

/** Shared Tailwind classes so every nav link has the same look and active state. */
const NAV_LINK_CLASS =
  'relative flex items-center gap-3 h-9 px-3 rounded-lg text-sm text-surface-600 dark:text-surface-400 hover:bg-surface-100 dark:hover:bg-surface-800/50 hover:text-surface-900 dark:hover:text-surface-100 transition-colors';
const NAV_LINK_ACTIVE_CLASS =
  'nav-active !bg-primary-500/10 !text-primary-600 dark:!text-primary-400 font-medium';

@Component({
  selector: 'app-basic-layout',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    Drawer,
    TranslatePipe,
    CommandPaletteComponent,
    BottomNavComponent,
    LanguageSelectorComponent,
    ThemeSelectorComponent,
    UserAvatarComponent,
    BankConsentBannerComponent,
  ],
  templateUrl: './basic-layout.component.html',
  styleUrl: './basic-layout.component.scss'
})
export class BasicLayoutComponent {
  private readonly router = inject(Router);
  protected readonly authService = inject(AuthService);

  protected readonly logoPath = "assets/svg/logo-initial.svg";
  protected readonly repoUrl = "https://github.com/Zapharaos/fihub-backend";
  protected readonly linkClass = NAV_LINK_CLASS;
  protected readonly activeClass = NAV_LINK_ACTIVE_CLASS;

  /** Sidebar content. Omit for public pages (no sidebar, no topbar). */
  @Input() nav: LayoutNav | undefined;

  protected readonly menuOpen = signal(false);

  /** Collapsed sidebar groups (persisted); a group holding the active page always stays open. */
  protected readonly collapsed = signal<Set<string>>(readCollapsedGroups());

  protected isCollapsed(group: LayoutGroup): boolean {
    if (!group.label || !this.collapsed().has(group.id)) {
      return false;
    }
    return !group.items.some(i => i.route && this.router.isActive(i.route, {
      paths: i.routeActiveExact ? 'exact' : 'subset', queryParams: 'ignored', fragment: 'ignored', matrixParams: 'ignored',
    }));
  }

  protected toggleGroup(id: string): void {
    const next = new Set(this.collapsed());
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    this.collapsed.set(next);
    writeCollapsedGroups(next);
  }
  protected readonly palette = inject(CommandPaletteService);

  /** Mobile bottom bar: first entries of the main groups plus the notifications entry (max 4). */
  protected mobileItems(): LayoutItem[] {
    const main = this.visibleGroups().flatMap(g => g.items);
    const extra = this.visibleBottom().filter(i => i.badge === 'notifications');
    return [...main.slice(0, 4 - extra.length), ...extra];
  }

  private allowed = (item: LayoutItem): boolean =>
    !item.permission || this.authService.currentUserHasPermission(item.permission);

  protected visibleGroups(): LayoutGroup[] {
    return (this.nav?.groups ?? [])
      .map(g => ({...g, items: g.items.filter(this.allowed)}))
      .filter(g => g.items.length > 0);
  }

  protected visibleBottom(): LayoutItem[] {
    return (this.nav?.bottom ?? []).filter(this.allowed);
  }

  /** Unread notifications badge (backend inbox). */
  private readonly inbox = inject(InboxService);

  protected unreadCount(): number {
    return this.inbox.unreadCount();
  }

  /** Full name when the API provides it, falling back to the e-mail. */
  protected displayName(u: {email?: string; first_name?: string; last_name?: string}): string {
    const name = [u.first_name, u.last_name].filter(Boolean).join(' ');
    return name || (u.email ?? '');
  }

  protected roleLabel(): string {
    return (this.authService.currentUserRoles ?? []).map(r => r.name).filter(Boolean).join(', ');
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected home(): void {
    this.router.navigate(['/']);
  }
}

const COLLAPSED_GROUPS_KEY = 'fihub.nav.collapsed';

/** Collapsed groups ids from the local storage (empty on the server or when unreadable). */
export function readCollapsedGroups(): Set<string> {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(COLLAPSED_GROUPS_KEY) : null;
    const ids = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(ids) ? ids.filter((i: unknown) => typeof i === 'string') : []);
  } catch {
    return new Set();
  }
}

function writeCollapsedGroups(ids: Set<string>): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(COLLAPSED_GROUPS_KEY, JSON.stringify([...ids]));
    }
  } catch {
    // Storage unavailable (private mode): the state is kept for the session only
  }
}
