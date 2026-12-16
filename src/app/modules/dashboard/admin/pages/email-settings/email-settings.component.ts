import {Component, inject, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {finalize} from 'rxjs';
import {TranslatePipe} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {InputText} from 'primeng/inputtext';
import {Select} from 'primeng/select';
import {ToggleSwitch} from 'primeng/toggleswitch';
import {Message} from 'primeng/message';
import {AdminService, ModelsEmailSettings as EmailSettings, ModelsEmailSettingsInput as EmailSettingsUpdate} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {handleErrors} from '@shared/utils/errors';

/** Builds the PUT body; an empty api key is omitted so the stored one is kept. */
export function toEmailSettingsUpdate(s: EmailSettings, apiKey: string): EmailSettingsUpdate {
  const body: EmailSettingsUpdate = {
    emails_enabled: s.emails_enabled, provider: s.provider, sender_name: (s.sender_name ?? '').trim(), sender_email: (s.sender_email ?? '').trim(),
  };
  if (apiKey.trim()) {
    body.api_key = apiKey.trim();
  }
  return body;
}

/** Admin email delivery settings (provider, sender, api key) with a test send. */
@Component({
  selector: 'app-admin-email-settings',
  imports: [FormsModule, TranslatePipe, Button, InputText, Select, ToggleSwitch, Message],
  template: `
    @if (settings(); as s) {
      <form class="flex flex-col gap-6" (ngSubmit)="save()">
        <section class="rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900/40 p-6 sm:p-8 flex flex-col gap-5">
          <div class="flex flex-row items-center justify-between gap-4">
          <label for="emails-enabled" class="flex flex-col gap-0.5">
            <span class="text-sm font-medium">{{ 'admin.email.enabled' | translate }}</span>
            <span class="text-xs text-surface-500 dark:text-surface-400">{{ 'admin.email.enabled-help' | translate }}</span>
          </label>
          <p-toggleswitch class="shrink-0" inputId="emails-enabled" name="emails_enabled" [(ngModel)]="s.emails_enabled" />
          </div>
        <div class="flex flex-col gap-1.5">
          <label for="provider" class="text-xs font-medium uppercase tracking-wide text-surface-500">{{ 'admin.email.provider' | translate }}</label>
          <p-select inputId="provider" name="provider" [options]="providers" [(ngModel)]="s.provider" styleClass="w-full" />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="sender-name" class="text-xs font-medium uppercase tracking-wide text-surface-500">{{ 'admin.email.sender-name' | translate }}</label>
          <input pInputText class="w-full" id="sender-name" name="sender_name" [(ngModel)]="s.sender_name" />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="sender-email" class="text-xs font-medium uppercase tracking-wide text-surface-500">{{ 'admin.email.sender-email' | translate }}</label>
          <input pInputText class="w-full" id="sender-email" name="sender_email" type="email" [(ngModel)]="s.sender_email" />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="api-key" class="text-xs font-medium uppercase tracking-wide text-surface-500">{{ 'admin.email.api-key' | translate }}</label>
          <input pInputText class="w-full" id="api-key" name="api_key" type="password" autocomplete="new-password" [(ngModel)]="apiKey"
                 [placeholder]="(s.api_key_set ? 'admin.email.api-key-configured' : '') | translate" />
          @if (s.api_key_set) {
            <span class="text-xs text-surface-500 dark:text-surface-400">{{ 'admin.email.api-key-keep' | translate }}</span>
          }
        </div>
        </section>

        <section class="rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900/40 p-6 sm:p-8 flex flex-col gap-1 text-sm">
          <span class="text-base font-semibold mb-2">{{ 'admin.email.status' | translate }}</span>
          <span>{{ 'admin.email.effective-provider' | translate }}: {{ s.effective_provider ?? s.provider }}</span>
          <span>{{ 'admin.email.source' | translate }}: {{ s.source ?? '-' }}</span>
          <span>{{ 'admin.email.app-env' | translate }}: {{ s.app_env ?? '-' }}</span>
          @if (s.app_env && s.app_env !== 'production') {
            <p-message severity="warn" size="small">{{ 'admin.email.non-production' | translate }}</p-message>
          }
        </section>

        <div class="flex justify-end gap-2 pt-1">
          <p-button type="submit" size="small" [label]="'actions.save' | translate" [loading]="saving()" />
          <p-button type="button" size="small" severity="secondary" icon="pi pi-send" [label]="'admin.email.test' | translate"
                    [loading]="testing()" (onClick)="test()" />
        </div>
      </form>
    }
  `,
})
export class EmailSettingsComponent implements OnInit {
  private readonly api = inject(AdminService);
  private readonly toast = inject(NotificationService);

  protected readonly providers = ['sendgrid', 'brevo'];
  protected readonly settings = signal<EmailSettings | undefined>(undefined);
  protected readonly saving = signal(false);
  protected readonly testing = signal(false);
  protected apiKey = '';

  ngOnInit(): void {
    this.api.getEmailSettings().subscribe({
      next: s => this.settings.set(s),
      error: e => handleErrors(e, this.toast),
    });
  }

  protected save(): void {
    const s = this.settings();
    if (!s) {
      return;
    }
    this.saving.set(true);
    this.api.updateEmailSettings(toEmailSettingsUpdate(s, this.apiKey)).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: updated => {
        this.settings.set(updated);
        this.apiKey = '';
        this.toast.showToastSuccess('admin.email.saved');
      },
      error: e => handleErrors(e, this.toast),
    });
  }

  protected test(): void {
    this.testing.set(true);
    this.api.sendTestEmail().pipe(finalize(() => this.testing.set(false))).subscribe({
      next: () => this.toast.showToastSuccess('admin.email.test-sent'),
      error: e => handleErrors(e, this.toast),
    });
  }
}
