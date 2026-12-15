import {Component, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {TranslatePipe} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {InputText} from 'primeng/inputtext';
import {Textarea} from 'primeng/textarea';
import {ToggleSwitch} from 'primeng/toggleswitch';
import {AdminService, ModelsOIDCSettings} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {ResponseError} from '@shared/utils/errors';

/** List settings edited as one entry per line */
type ListField = 'additional_scopes' | 'allowed_roles' | 'admin_roles' | 'role_mapping';

/** Single sign-on (OpenID Connect) settings of the instance */
@Component({
  selector: 'app-admin-sso',
  imports: [FormsModule, TranslatePipe, Button, InputText, Textarea, ToggleSwitch],
  templateUrl: './sso.component.html',
})
export class AdminSsoComponent implements OnInit {
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected settings: ModelsOIDCSettings = {};
  /** Textarea contents of the list settings */
  protected lists: Record<ListField, string> = {additional_scopes: '', allowed_roles: '', admin_roles: '', role_mapping: ''};
  /** Write only: empty keeps the stored secret */
  protected clientSecret = '';

  constructor(
    private adminService: AdminService,
    private notificationService: NotificationService,
  ) {}

  ngOnInit(): void {
    this.adminService.getOIDCSettings().subscribe({
      next: settings => this.load(settings),
      error: () => this.loading.set(false),
    });
  }

  protected save(): void {
    const toList = (value: string) => value.split('\n').map(v => v.trim()).filter(Boolean);
    this.saving.set(true);
    this.adminService.setOIDCSettings({
      ...this.settings,
      client_secret: this.clientSecret || undefined,
      additional_scopes: toList(this.lists.additional_scopes),
      allowed_roles: toList(this.lists.allowed_roles),
      admin_roles: toList(this.lists.admin_roles),
      role_mapping: toList(this.lists.role_mapping),
    }).subscribe({
      next: settings => {
        this.load(settings);
        this.saving.set(false);
        this.notificationService.showToastSuccess('admin.sso.messages.saved');
      },
      error: (error: ResponseError) => {
        this.saving.set(false);
        const code = error.error?.message;
        this.notificationService.showToastError(code?.startsWith('oidc-') ? `admin.sso.errors.${code}` : 'admin.sso.errors.save');
      },
    });
  }

  private load(settings: ModelsOIDCSettings): void {
    this.settings = settings;
    this.clientSecret = '';
    for (const field of Object.keys(this.lists) as ListField[]) {
      this.lists[field] = (settings[field] ?? []).join('\n');
    }
    this.loading.set(false);
  }
}
