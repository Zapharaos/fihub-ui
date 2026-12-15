import {Component, OnInit, signal} from '@angular/core';
import {RouterLink} from "@angular/router";
import {TranslatePipe} from "@ngx-translate/core";
import {StatCardsSkeletonComponent} from "@shared/components/stat-cards-skeleton/stat-cards-skeleton.component";
import {catchError, of} from "rxjs";
import {AdminService, AuthService as AuthApiService, BrokerService, ModelsAuthConfig, ModelsBroker, RoleService, UserService} from "@core/api";
import {FormsModule} from "@angular/forms";
import {ToggleSwitch} from "primeng/toggleswitch";
import {NotificationService} from "@shared/services/notification.service";
import {AuthService} from "@core/services/auth.service";

interface AdminTile {
  key: string;
  route: string;
  icon: string;
  value: number | undefined;
  hint?: string;
  hintParams?: Record<string, number>;
}

/** Admin overview: stat tiles (real counts from the API) linking to each admin section. */
@Component({
  selector: 'app-overview',
  imports: [RouterLink, TranslatePipe, StatCardsSkeletonComponent, FormsModule, ToggleSwitch],
  templateUrl: './overview.component.html',
  styleUrl: './overview.component.scss'
})
export class OverviewComponent implements OnInit {
  protected readonly loading = signal(true);
  protected readonly tiles = signal<AdminTile[]>([]);
  /** Signup setting, shown to the admins allowed to change it */
  protected readonly authConfig = signal<ModelsAuthConfig | null>(null);

  constructor(
    private authService: AuthService,
    private userService: UserService,
    private roleService: RoleService,
    private brokerService: BrokerService,
    private authApiService: AuthApiService,
    private adminService: AdminService,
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

  ngOnInit(): void {
    const can = (p: string) => this.authService.currentUserHasPermission(p);
    if (can('admin.settings.update')) {
      this.authApiService.authConfig().subscribe(config => this.authConfig.set(config));
    }
    const safe = <T>(obs: import('rxjs').Observable<T>) => obs.pipe(catchError(() => of(undefined)));
    let pending = 3;
    const tiles: Record<string, AdminTile> = {};
    const done = () => {
      if (--pending === 0) {
        this.tiles.set(['brokers', 'users', 'roles'].map(k => tiles[k]).filter(Boolean));
        this.loading.set(false);
      }
    };

    if (can('front.admin.brokers')) {
      safe(this.brokerService.listBrokers()).subscribe(list => {
        const brokers = list as ModelsBroker[] | undefined;
        tiles['brokers'] = {
          key: 'brokers', route: '/dashboard/admin/brokers', icon: 'pi-building', value: brokers?.length,
          hint: 'admin.overview.tiles.brokers-hint',
          hintParams: {disabled: brokers?.filter(b => b.disabled).length ?? 0},
        };
        done();
      });
    } else { done(); }

    if (can('front.admin.users')) {
      safe(this.userService.listUsersWithRoles()).subscribe(list => {
        tiles['users'] = {key: 'users', route: '/dashboard/admin/users', icon: 'pi-users', value: list?.length};
        done();
      });
    } else { done(); }

    if (can('front.admin.roles')) {
      safe(this.roleService.listRoles()).subscribe(list => {
        tiles['roles'] = {key: 'roles', route: '/dashboard/admin/roles', icon: 'pi-shield', value: list?.length};
        done();
      });
    } else { done(); }
  }
}
