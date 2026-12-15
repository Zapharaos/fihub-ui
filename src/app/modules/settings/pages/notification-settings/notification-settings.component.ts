import {Component, inject, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {NgTemplateOutlet} from '@angular/common';
import {forkJoin} from 'rxjs';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {Dialog} from 'primeng/dialog';
import {InputText} from 'primeng/inputtext';
import {Select} from 'primeng/select';
import {ToggleSwitch} from 'primeng/toggleswitch';
import {
  HandlersNotificationChannelRequest as NotificationChannelInput, ModelsNotificationCatalog as NotificationCatalog,
  ModelsNotificationChannel as NotificationChannel, NotificationService as NotificationApiService,
} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {ConfirmService} from '@shared/services/confirm.service';
import {handleErrors} from '@shared/utils/errors';
import {AlertSettingsComponent, isAlertEnabled} from './alert-settings.component';
import {AuthService} from '@core/services/auth.service';
import {CellValue, cellKey, Cells, cellsToRules, effectiveCell, rulesToCells, ScopeKind} from './rules';

type ChannelType = 'email' | 'discord' | 'slack' | 'webhook';

const DEFAULT_USERNAME = 'Fihub';
const defaultIcon = () => `${typeof window !== 'undefined' ? window.location.origin : ''}/icons/icon-192.png`;

/** User notification channels (email, Discord, Slack, webhook) and the delivery rules matrix. */
@Component({
  selector: 'app-notification-settings',
  imports: [AlertSettingsComponent, FormsModule, NgTemplateOutlet, TranslatePipe, Button, Dialog, InputText, Select, ToggleSwitch],
  template: `
    <div class="flex flex-col gap-8">
      <header class="flex flex-col gap-1">
        <h1 class="text-xl font-semibold tracking-tight m-0">{{ 'notification-settings.title' | translate }}</h1>
      </header>

      <app-alert-settings />

      <section class="flex flex-col gap-3">
        <div class="flex items-center justify-between gap-3">
          <div class="flex flex-col gap-0.5">
            <h2 class="text-base font-semibold m-0">{{ 'notification-settings.channels.title' | translate }}</h2>
            <p class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'notification-settings.channels.description' | translate }}</p>
          </div>
          <p-button size="small" icon="pi pi-plus" [label]="'actions.create' | translate" (onClick)="openForm()" />
        </div>
        <div class="rounded-xl border border-surface-200 dark:border-surface-800 divide-y divide-surface-200 dark:divide-surface-800">
          @for (c of channels(); track c.id) {
            <div class="flex flex-wrap items-center justify-between gap-3 p-4">
              <div class="flex flex-col gap-0.5">
                <span class="text-sm font-medium">{{ c.name }}</span>
                <span class="text-xs text-surface-500 dark:text-surface-400">
                  {{ 'notification-settings.types.' + c.type | translate }} {{ c.url_masked ?? '' }}
                  @if (!c.enabled) { · {{ 'notification-settings.channels.disabled' | translate }} }
                </span>
              </div>
              <div class="flex gap-1">
                <p-button size="small" severity="secondary" icon="pi pi-send" [label]="'notification-settings.channels.test' | translate" (onClick)="test(c)" />
                <p-button size="small" severity="secondary" icon="pi pi-pencil" [ariaLabel]="'actions.edit' | translate" (onClick)="openForm(c)" />
                <p-button size="small" severity="danger" icon="pi pi-trash" [ariaLabel]="'actions.delete' | translate" (onClick)="remove($event, c)" />
              </div>
            </div>
          } @empty {
            <p class="text-sm text-surface-500 p-4 m-0">{{ 'notification-settings.channels.empty' | translate }}</p>
          }
        </div>
      </section>

      <section class="flex flex-col gap-3">
        <div class="flex flex-col gap-0.5">
          <h2 class="text-base font-semibold m-0">{{ 'notification-settings.rules.title' | translate }}</h2>
          <p class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'notification-settings.rules.description' | translate }}</p>
        </div>
        @if (channels().length) {
          <div class="overflow-x-auto rounded-xl border border-surface-200 dark:border-surface-800">
            <table class="w-full text-sm">
              <thead>
                <tr>
                  <th class="text-left p-3"></th>
                  @for (c of channels(); track c.id) { <th class="text-left p-3 font-medium">{{ c.name }}</th> }
                </tr>
              </thead>
              <tbody>
                <ng-container *ngTemplateOutlet="row; context: {kind: 'global', key: '', label: ('notification-settings.rules.all' | translate), description: ('notification-settings.rules.all-help' | translate)}" />
                @for (cat of catalog().categories; track cat.key) {
                  <ng-container *ngTemplateOutlet="row; context: {kind: 'category', key: cat.key, category: cat.key, label: categoryLabel(cat.key), description: ('notification-settings.category-help.' + cat.key | translate), expandable: true}" />
                  @if (expanded()[cat.key ?? '']) {
                    @for (ev of cat.events; track ev) {
                      <ng-container *ngTemplateOutlet="row; context: {kind: 'event', key: ev, category: cat.key, event: ev, label: eventLabel(ev), description: ('notification-settings.events.' + ev + '.description' | translate), indent: true}" />
                    }
                  }
                }
              </tbody>
            </table>
          </div>
          <ng-template #row let-kind="kind" let-key="key" let-category="category" let-event="event" let-label="label" let-description="description" let-expandable="expandable" let-indent="indent">
            <tr class="border-t border-surface-200 dark:border-surface-800" [class.opacity-50]="alertOff(event)">
              <td class="p-3" [class.pl-8]="indent">
                @if (expandable) {
                  <button type="button" class="bg-transparent border-0 cursor-pointer p-0 text-inherit font-medium" (click)="toggle(key)"
                          [attr.aria-expanded]="!!expanded()[key]">
                    <i class="pi text-xs mr-1" [class.pi-chevron-down]="expanded()[key]" [class.pi-chevron-right]="!expanded()[key]"></i>{{ label }}
                  </button>
                } @else {
                  <span class="font-medium">{{ label }}</span>
                }
                @if (alertOff(event)) {
                  <span class="block text-xs text-orange-600 dark:text-orange-400 mt-0.5">{{ 'notification-settings.rules.alert-off' | translate }}</span>
                } @else if (description) {
                  <span class="block text-xs text-surface-500 dark:text-surface-400 mt-0.5">{{ description }}</span>
                }
              </td>
              @for (c of channels(); track c.id) {
                <td class="p-2">
                  <p-select size="small" appendTo="body" styleClass="w-40" [disabled]="alertOff(event) || savingRules()" [ariaLabel]="label + ' - ' + c.name"
                            [options]="kind === 'global' ? globalOptions : scopedOptions" optionLabel="label" optionValue="value"
                            [ngModel]="cell(kind, key, c.id)" (ngModelChange)="setCell(kind, key, c.id, $event)">
                    <ng-template #selectedItem let-o>
                      {{ o.label }}@if (o.value === 'inherit') { ({{ 'notification-settings.values.' + effective(c.id, category, event) | translate }}) }
                    </ng-template>
                  </p-select>
                </td>
              }
            </tr>
          </ng-template>
        } @else {
          <p class="text-sm text-surface-500 m-0">{{ 'notification-settings.rules.no-channels' | translate }}</p>
        }
      </section>
    </div>

    <p-dialog [header]="(editing ? 'actions.edit' : 'actions.create') | translate" [(visible)]="formVisible" [modal]="true" styleClass="w-full max-w-lg">
      <form class="flex flex-col gap-4" (ngSubmit)="saveChannel()">
        <div class="flex flex-col gap-1">
          <label for="ch-type" class="text-sm font-medium">{{ 'notification-settings.fields.type.title' | translate }}</label>
          <span class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'notification-settings.fields.type.description' | translate }}</span>
          <p-select inputId="ch-type" name="type" [options]="types" optionLabel="label" optionValue="value" [(ngModel)]="form.type"
                    [disabled]="!!editing" styleClass="w-full" appendTo="body" />
        </div>
<div class="flex flex-col gap-1">
          <label for="ch-name" class="text-sm font-medium">{{ 'notification-settings.fields.name.title' | translate }}</label>
          <span class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'notification-settings.fields.name.description' | translate }}</span>
          <input pInputText id="ch-name" name="name" required [(ngModel)]="form.name" />
        </div>
        @if (form.type === 'email') {
          <span class="text-xs text-surface-500 dark:text-surface-400">{{ 'notification-settings.channels.email-help' | translate }}</span>
        } @else {
          <div class="flex flex-col gap-1">
            <label for="ch-url" class="text-sm font-medium">{{ 'notification-settings.fields.url.title' | translate }}</label>
            <span class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'notification-settings.fields.url.' + form.type | translate }}</span>
            <input pInputText id="ch-url" name="url" type="url" [required]="!editing" [(ngModel)]="form.url"
                   [placeholder]="editing?.url_masked ?? ''" />
            @if (editing) { <span class="text-xs text-surface-500">{{ 'notification-settings.channels.url-keep' | translate }}</span> }
          </div>
        }
        @if (form.type !== 'email') {
          <div class="flex flex-col gap-1">
            <label for="ch-username" class="text-sm font-medium">{{ 'notification-settings.fields.username.title' | translate }}</label>
            <span class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'notification-settings.fields.username.description' | translate }}</span>
            <input pInputText id="ch-username" name="username" placeholder="Fihub" [(ngModel)]="form.username" />
          </div>
          <div class="flex flex-col gap-1">
            <label for="ch-icon" class="text-sm font-medium">{{ 'notification-settings.fields.icon.title' | translate }}</label>
            <span class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'notification-settings.fields.icon.description' | translate }}</span>
            <input pInputText id="ch-icon" name="icon" type="url" [(ngModel)]="form.icon" />
          </div>
        }
        @if (form.type === 'webhook') {
          <span class="text-xs text-surface-500">{{ 'notification-settings.channels.webhook-help' | translate }}</span>
          <pre class="text-xs m-0 p-3 rounded bg-surface-100 dark:bg-surface-800 overflow-x-auto">{{ webhookPayload }}</pre>
        }
        <div class="flex flex-row items-center justify-between gap-4">
          <label for="ch-enabled" class="flex flex-col gap-0.5">
            <span class="text-sm font-medium">{{ 'notification-settings.fields.enabled.title' | translate }}</span>
            <span class="text-xs text-surface-500 dark:text-surface-400">{{ 'notification-settings.fields.enabled.description' | translate }}</span>
          </label>
          <p-toggleswitch class="shrink-0" inputId="ch-enabled" name="enabled" [(ngModel)]="form.enabled" />
        </div>
        <div class="flex justify-end gap-2">
          <p-button type="button" severity="secondary" icon="pi pi-send" [label]="'notification-settings.channels.test' | translate"
                    [loading]="testingChannel()" (onClick)="testForm()" />
          <p-button type="button" severity="secondary" [label]="'actions.cancel' | translate" (onClick)="formVisible = false" />
          <p-button type="submit" [label]="'actions.save' | translate" [loading]="savingChannel()" />
        </div>
      </form>
    </p-dialog>
  `,
})
export class NotificationSettingsComponent implements OnInit {
  private readonly api = inject(NotificationApiService);
  private readonly toast = inject(NotificationService);
  private readonly confirm = inject(ConfirmService);
  private readonly translate = inject(TranslateService);
  private readonly auth = inject(AuthService);

  /** An alert switched off above is never raised, so its rules are disabled. */
  protected alertOff(event?: string): boolean {
    return !!event && !isAlertEnabled(this.auth.user(), event);
  }

  protected readonly channels = signal<NotificationChannel[]>([]);
  protected readonly catalog = signal<NotificationCatalog>({categories: []});
  protected readonly cells = signal<Cells>({});
  protected readonly expanded = signal<Record<string, boolean>>({});
  protected readonly savingRules = signal(false);
  protected readonly savingChannel = signal(false);
  protected readonly testingChannel = signal(false);

  protected readonly types = (['email', 'discord', 'slack', 'webhook'] as ChannelType[])
    .map(value => {
      const t = this.translate;
      return {value, get label() { return t.instant(`notification-settings.types.${value}`); }};
    });
  private readonly valueOption = (value: CellValue) => ({value, label: this.translate.instant(`notification-settings.values.${value}`)});
  protected readonly globalOptions = (['off', 'instant', 'daily', 'weekly'] as CellValue[]).map(this.valueOption);
  protected readonly scopedOptions = [this.valueOption('inherit'), ...this.globalOptions];
  protected readonly webhookPayload = JSON.stringify({type: 'sync-failed', title: '…', text: '…', data: {}, created_at: '2026-01-01T00:00:00Z', username: 'Fihub', icon_url: 'https://…/icons/icon-192.png'}, null, 2);

  protected formVisible = false;
  protected editing: NotificationChannel | undefined;
  protected form = this.emptyForm();

  ngOnInit(): void {
    forkJoin([this.api.listNotificationChannels(), this.api.getNotificationCatalog(), this.api.listNotificationRules()]).subscribe({
      next: ([channels, catalog, rules]) => {
        this.channels.set(channels ?? []);
        this.catalog.set(catalog ?? {categories: []});
        this.cells.set(rulesToCells(rules ?? []));
      },
      error: e => handleErrors(e, this.toast),
    });
  }

  protected categoryLabel(key = ''): string {
    return this.labelOr(`notification-settings.categories.${key}`, key);
  }

  protected eventLabel(key: string): string {
    return this.labelOr(`notification-settings.events.${key}.title`, key);
  }

  private labelOr(i18nKey: string, fallback: string): string {
    const v = this.translate.instant(i18nKey);
    return v === i18nKey ? fallback : v;
  }

  protected toggle(key: string): void {
    this.expanded.update(e => ({...e, [key]: !e[key]}));
  }

  protected cell(kind: ScopeKind, key: string, channelId = ''): CellValue {
    return this.cells()[cellKey(kind, key, channelId)] ?? (kind === 'global' ? 'off' : 'inherit');
  }

  protected setCell(kind: ScopeKind, key: string, channelId: string | undefined, value: CellValue): void {
    this.cells.update(c => ({...c, [cellKey(kind, key, channelId ?? '')]: value}));
    this.saveRules(); // saved on change, like the other settings
  }

  protected effective(channelId = '', category?: string, event?: string): string {
    // the inherited value comes from the parent scope, not the cell itself
    return event ? effectiveCell(this.cells(), channelId, category, undefined) : effectiveCell(this.cells(), channelId);
  }

  protected saveRules(): void {
    this.savingRules.set(true);
    this.api.replaceNotificationRules(cellsToRules(this.cells())).subscribe({
      next: rules => {
        this.savingRules.set(false);
        this.cells.set(rulesToCells(rules ?? cellsToRules(this.cells())));
        this.toast.showToastSuccess('settings.saved');
      },
      error: e => {
        this.savingRules.set(false);
        handleErrors(e, this.toast);
      },
    });
  }

  protected openForm(channel?: NotificationChannel): void {
    this.editing = channel;
    this.form = channel ? {
      type: channel.type as ChannelType, name: channel.name ?? '', url: '', username: channel.username || DEFAULT_USERNAME,
      icon: (channel.type === 'discord' ? channel.avatar_url : channel.icon_url) || defaultIcon(), enabled: !!channel.enabled,
    } : this.emptyForm();
    this.formVisible = true;
  }

  /** Builds the request body from the form, or undefined (with an error toast) when a required field is missing. */
  private channelBody(): NotificationChannelInput | undefined {
    const f = this.form;
    if (!f.name.trim() || (f.type !== 'email' && !this.editing && !f.url.trim())) {
      this.toast.showToastError('error.required');
      return undefined;
    }
    const body: NotificationChannelInput = {type: f.type, name: f.name.trim(), enabled: f.enabled};
    if (f.type !== 'email') {
      if (f.url.trim()) {
        body.url = f.url.trim();
      }
      body.username = f.username || DEFAULT_USERNAME;
      // the default icon is left to the backend (it may not be https locally)
      const icon = f.icon && f.icon !== defaultIcon() ? f.icon : undefined;
      if (f.type === 'discord') {
        body.avatar_url = icon;
      } else {
        body.icon_url = icon;
      }
    }
    return body;
  }

  /** Sends a test message to the configuration in the form (saved or not). */
  protected testForm(): void {
    const body = this.channelBody();
    if (!body) {
      return;
    }
    this.testingChannel.set(true);
    this.api.testNotificationChannelConfig(body, this.editing?.id).subscribe({
      next: () => {
        this.testingChannel.set(false);
        this.toast.showToastSuccess('notification-settings.channels.test-sent');
      },
      error: e => {
        this.testingChannel.set(false);
        handleErrors(e, this.toast);
      },
    });
  }

  protected saveChannel(): void {
    const body = this.channelBody();
    if (!body) {
      return;
    }
    this.savingChannel.set(true);
    const req = this.editing ? this.api.updateNotificationChannel(this.editing.id!, body) : this.api.createNotificationChannel(body);
    req.subscribe({
      next: () => {
        this.savingChannel.set(false);
        this.formVisible = false;
        this.reloadChannels();
      },
      error: e => {
        this.savingChannel.set(false);
        handleErrors(e, this.toast);
      },
    });
  }

  protected remove(event: Event, channel: NotificationChannel): void {
    this.confirm.showDeleteConfirmation({
      event,
      accept: () => this.api.deleteNotificationChannel(channel.id!).subscribe({
        next: () => this.reloadChannels(),
        error: e => handleErrors(e, this.toast),
      }),
    });
  }

  protected test(channel: NotificationChannel): void {
    this.api.testNotificationChannel(channel.id!).subscribe({
      next: () => this.toast.showToastSuccess('notification-settings.channels.test-sent'),
      error: e => handleErrors(e, this.toast),
    });
  }

  private reloadChannels(): void {
    this.api.listNotificationChannels().subscribe({next: c => this.channels.set(c ?? []), error: e => handleErrors(e, this.toast)});
  }

  private emptyForm() {
    return {type: 'email' as ChannelType, name: '', url: '', username: DEFAULT_USERNAME, icon: defaultIcon(), enabled: true};
  }
}
