import {Component, OnInit, signal} from '@angular/core';
import {RouterLink} from "@angular/router";
import {TranslatePipe} from "@ngx-translate/core";
import {StatCardsSkeletonComponent} from "@shared/components/stat-cards-skeleton/stat-cards-skeleton.component";
import {catchError, forkJoin, Observable, of} from "rxjs";
import {
  AdminService, AuditService, AuthService as AuthApiService, BrokerService, ModelsAuditEvent, ModelsAuthConfig,
  ModelsEmailSettings, ModelsOIDCSettings, ModelsUserWithRoles, RoleService, SyncService, UserService
} from "@core/api";
import {FormsModule} from "@angular/forms";
import {ToggleSwitch} from "primeng/toggleswitch";
import {Tag} from "primeng/tag";
import {NotificationService} from "@shared/services/notification.service";
import {AuthService} from "@core/services/auth.service";
import {UtcDatePipe} from "@shared/pipes/utc-date.pipe";
import {UserAvatarComponent} from "@shared/components/user-avatar/user-avatar.component";
import {AUDIT_EVENT_TYPES} from "@modules/dashboard/admin/pages/audit/audit.component";

interface AdminTile {
  key: string;
  label: string;
  route: string;
  icon: string;
  value: string | number | undefined;
  hint: string;
  hintParams?: Record<string, number>;
}

const DAY = 24 * 3600 * 1000;

/** Admin dashboard: KPI tiles, recent activity, recent signups and configuration status, each shown only with its permission. */
@Component({
  selector: 'app-overview',
  imports: [RouterLink, TranslatePipe, StatCardsSkeletonComponent, FormsModule, ToggleSwitch, Tag, UtcDatePipe, UserAvatarComponent],
  templateUrl: './overview.component.html',
  styleUrl: './overview.component.scss'
})
export class OverviewComponent implements OnInit {
  protected readonly loading = signal(true);
  protected readonly tiles = signal<AdminTile[]>([]);
  protected readonly events = signal<ModelsAuditEvent[] | null>(null);
  protected readonly suspicious = signal<number | null>(null);
  protected readonly newUsers = signal<ModelsUserWithRoles[] | null>(null);
  protected readonly email = signal<ModelsEmailSettings | null>(null);
  protected readonly sso = signal<ModelsOIDCSettings | null>(null);
  /** Signup setting, shown to the admins allowed to change it */
  protected readonly authConfig = signal<ModelsAuthConfig | null>(null);

  constructor(
    private authService: AuthService,
    private userService: UserService,
    private roleService: RoleService,
    private brokerService: BrokerService,
    private authApiService: AuthApiService,
    private adminService: AdminService,
    private auditService: AuditService,
    private syncService: SyncService,
    private notificationService: NotificationService,
  ) {}

  protected setSignupEnabled(enabled: boolean): void {
    this.adminService.setSignupEnabled({enabled}).subscribe({
      next: (config) => this.authConfig.set(config),
      error: () => {
        this.notificationService.showToastError('admin.overview.signup.update-error');
        this.authConfig.update(c => c ? {...c} : c); // restore the switch
      },
    });
  }

  protected typeLabel(type: string | undefined): string {
    return `admin.audit.types.${type && (AUDIT_EVENT_TYPES as readonly string[]).includes(type) ? type : 'other'}`;
  }

  protected severity(e: ModelsAuditEvent): 'success' | 'danger' | 'warn' | 'secondary' {
    if (e.event_type === 'login_suspicious') return 'warn';
    if (e.status === 'failure') return 'danger';
    return e.event_type?.startsWith('login') ? 'success' : 'secondary';
  }

  ngOnInit(): void {
    const can = (p: string) => this.authService.currentUserHasPermission(p);
    // Every block is optional: a failing or forbidden call hides its block instead of breaking the page
    const safe = <T>(allowed: boolean, obs: () => Observable<T>) => allowed ? obs().pipe(catchError(() => of(undefined))) : of(undefined);
    const now = Date.now();
    const weekAgo = new Date(now - 7 * DAY).toISOString();
    const monthAgo = now - 30 * DAY;

    if (can('admin.settings.update')) {
      this.authApiService.authConfig().subscribe(config => this.authConfig.set(config));
      safe(true, () => this.adminService.getOIDCSettings()).subscribe(s => this.sso.set(s ?? null));
    }
    safe(can('admin.settings.read'), () => this.adminService.getEmailSettings()).subscribe(s => this.email.set(s ?? null));

    const canAudit = can('front.admin.audit');
    safe(canAudit, () => this.auditService.listAuditEvents(undefined, undefined, undefined, undefined, undefined, undefined, 1, 8))
      .subscribe(p => this.events.set(p?.items ?? (canAudit ? [] : null)));
    safe(canAudit, () => this.auditService.listSuspiciousLogins(weekAgo, undefined, 1, 1))
      .subscribe(p => this.suspicious.set(p?.total ?? null));

    forkJoin({
      users: safe(can('front.admin.users'), () => this.userService.listUsersWithRoles()),
      roles: safe(can('front.admin.roles'), () => this.roleService.listRoles()),
      brokers: safe(can('front.admin.brokers'), () => this.brokerService.listBrokers()),
      sync: safe(can('front.admin.sync'), () => this.syncService.adminSyncStats(weekAgo)),
    }).subscribe(({users, roles, brokers, sync}) => {
      const tiles: AdminTile[] = [];
      if (users) {
        const recent = users.filter(u => u.created_at && Date.parse(u.created_at) >= monthAgo)
          .sort((a, b) => Date.parse(b.created_at!) - Date.parse(a.created_at!));
        this.newUsers.set(recent.slice(0, 5));
        tiles.push({key: 'users', label: 'admin.users.title', route: '/dashboard/admin/users', icon: 'pi-users',
          value: users.length, hint: 'admin.overview.tiles.users-hint', hintParams: {count: recent.length}});
      }
      if (roles) {
        tiles.push({key: 'roles', label: 'admin.roles.title', route: '/dashboard/admin/roles', icon: 'pi-key',
          value: roles.length, hint: 'admin.overview.tiles.manage'});
      }
      if (brokers) {
        tiles.push({key: 'brokers', label: 'admin.brokers.title', route: '/dashboard/admin/brokers', icon: 'pi-building',
          value: brokers.length, hint: 'admin.overview.tiles.brokers-hint',
          hintParams: {disabled: brokers.filter(b => b.disabled).length}});
      }
      if (sync) {
        tiles.push({key: 'sync', label: 'admin.overview.tiles.sync', route: '/dashboard/admin/sync', icon: 'pi-sync',
          value: sync.total ? `${Math.round((sync.success_rate ?? 0) * 100)}%` : '-', // the API returns a ratio (0-1)
          hint: 'admin.overview.tiles.sync-hint', hintParams: {total: sync.total ?? 0, errors: sync.error ?? 0}});
      }
      this.tiles.set(tiles);
      this.loading.set(false);
    });
  }
}
