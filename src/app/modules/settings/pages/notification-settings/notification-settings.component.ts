import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {NgTemplateOutlet} from '@angular/common';
import {forkJoin} from 'rxjs';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {Button} from 'primeng/button';
import {Dialog} from 'primeng/dialog';
import {InputText} from 'primeng/inputtext';
import {Select} from 'primeng/select';
import {ToggleSwitch} from 'primeng/toggleswitch';
import {Tab, TabList, TabPanel, TabPanels, Tabs} from 'primeng/tabs';
import {
  HandlersNotificationChannelRequest as NotificationChannelInput, ModelsNotificationCatalog as NotificationCatalog,
  ModelsNotificationChannel as NotificationChannel, ModelsUserPreferences, NotificationService as NotificationApiService, UserService,
} from '@core/api';
import {NotificationService} from '@shared/services/notification.service';
import {ConfirmService} from '@shared/services/confirm.service';
import {handleErrors} from '@shared/utils/errors';
import {AlertSettingsComponent, isAlertEnabled, RECAP_TOGGLES} from './alert-settings.component';
import {AuthService} from '@core/services/auth.service';
import {CellValue, cellKey, Cells, cellsToRules, effectiveCell, rulesToCells, ScopeKind} from './rules';

type ChannelType = 'email' | 'discord' | 'slack' | 'webhook';

const DEFAULT_USERNAME = 'Fihub';
const defaultIcon = () => `${typeof window !== 'undefined' ? window.location.origin : ''}/icons/icon-192.png`;

/** Notification settings, one tab each: channels (where), alerts (what is raised), delivery (alerts to channels), recaps. */
@Component({
  selector: 'app-notification-settings',
  imports: [AlertSettingsComponent, FormsModule, NgTemplateOutlet, TranslatePipe, Button, Dialog, InputText, Select, ToggleSwitch,
    Tabs, TabList, Tab, TabPanels, TabPanel],
  template: `
    <div class="flex flex-col gap-6">
      <header class="flex flex-col gap-1">
        <h1 class="text-xl font-semibold tracking-tight m-0">{{ 'notification-settings.title' | translate }}</h1>
        <p class="text-sm text-surface-500 dark:text-surface-400 m-0">{{ 'notification-settings.subtitle' | translate }}</p>
      </header>

      <p-tabs [(value)]="tab">
        <p-tablist>
          <p-tab value="channels"><i class="pi pi-send !text-xs mr-2"></i>{{ 'notification-settings.tabs.channels' | translate }}</p-tab>
          <p-tab value="alerts"><i class="pi pi-bell !text-xs mr-2"></i>{{ 'notification-settings.tabs.alerts' | translate }}</p-tab>
          <p-tab value="delivery"><i class="pi pi-sitemap !text-xs mr-2"></i>{{ 'notification-settings.tabs.delivery' | translate }}</p-tab>
          <p-tab value="recaps"><i class="pi pi-chart-line !text-xs mr-2"></i>{{ 'notification-settings.tabs.recaps' | translate }}</p-tab>
        </p-tablist>
        <p-tabpanels class="!px-0">
      <p-tabpanel value="channels">
      <section class="flex flex-col gap-3">
        <div class="flex items-center justify-between gap-3">
          <div class="flex flex-col gap-0.5">
            <h2 class="text-base font-semibold m-0">{{ 'notification-settings.channels.title' | translate }}</h2>
            <p class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'notification-settings.channels.description' | translate }}</p>
          </div>
          <p-button size="small" icon="pi pi-plus" [label]="'actions.create' | translate" (onClick)="openForm()" />
        </div>
        <div class="rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900/40 divide-y divide-surface-200 dark:divide-surface-800">
          @for (c of channels(); track c.id) {
            <div class="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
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
            <p class="text-sm text-surface-500 dark:text-surface-400 p-5 sm:p-6 m-0">{{ 'notification-settings.channels.empty' | translate }}</p>
          }
        </div>
      </section>
      </p-tabpanel>

      <p-tabpanel value="alerts"><app-alert-settings /></p-tabpanel>

      <p-tabpanel value="delivery">
      <section class="flex flex-col gap-3">
        <div class="flex flex-col gap-0.5">
          <h2 class="text-base font-semibold m-0">{{ 'notification-settings.rules.title' | translate }}</h2>
          <p class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'notification-settings.rules.description' | translate }}</p>
        </div>
        @if (channels().length) {
          <div class="overflow-x-auto rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900/40">
            <table class="w-full text-sm">
              <thead>
                <tr>
                  <th class="text-left px-5 py-3 sm:px-6"></th>
                  @for (c of channels(); track c.id) { <th class="text-left p-3 text-sm font-medium">{{ c.name }}</th> }
                </tr>
              </thead>
              <tbody>
                <ng-container *ngTemplateOutlet="row; context: {kind: 'global', key: '', label: ('notification-settings.rules.all' | translate), description: ('notification-settings.rules.all-help' | translate)}" />
                @for (cat of routedCategories(); track cat.key) {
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
              <td class="px-5 py-4 sm:px-6" [class.!pl-10]="indent">
                @if (expandable) {
                  <button type="button" class="bg-transparent border-0 cursor-pointer p-0 text-inherit text-sm font-medium" (click)="toggle(key)"
                          [attr.aria-expanded]="!!expanded()[key]">
                    <i class="pi text-xs mr-1" [class.pi-chevron-down]="expanded()[key]" [class.pi-chevron-right]="!expanded()[key]"></i>{{ label }}
                  </button>
                } @else {
                  <span class="text-sm font-medium">{{ label }}</span>
                }
                @if (alertOff(event)) {
                  <span class="block text-xs text-orange-600 dark:text-orange-400 mt-0.5">{{ 'notification-settings.rules.alert-off' | translate }}</span>
                } @else if (description) {
                  <span class="block text-xs text-surface-500 dark:text-surface-400 mt-0.5">{{ description }}</span>
                }
              </td>
              @for (c of channels(); track c.id) {
                <td class="p-3">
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
          <div class="rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900/40"><p class="text-sm text-surface-500 dark:text-surface-400 p-5 sm:p-6 m-0">{{ 'notification-settings.rules.no-channels' | translate }}</p></div>
        }
      </section>
      </p-tabpanel>

      <p-tabpanel value="recaps">
      <section class="flex flex-col gap-3">
        <div class="flex flex-col gap-0.5">
          <h2 class="text-base font-semibold m-0">{{ 'settings.recaps.title' | translate }}</h2>
          <p class="text-xs text-surface-500 dark:text-surface-400 m-0">{{ 'settings.recaps.description' | translate }} {{ 'settings.recaps.channels-help' | translate }}</p>
        </div>
        <div class="rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900/40 divide-y divide-surface-200 dark:divide-surface-800">
          @for (key of recapToggles; track key) {
            <div class="flex flex-col gap-3 p-5 sm:p-6">
              <div class="flex flex-row items-center justify-between gap-4">
                <label class="flex flex-col gap-0.5" [for]="'recap-' + key">
                  <span class="text-sm font-medium">{{ 'settings.recaps.' + key + '.title' | translate }}</span>
                  <span class="text-xs text-surface-500 dark:text-surface-400">{{ 'settings.recaps.' + key + '.description' | translate }}</span>
                </label>
                <div class="flex items-center gap-3 shrink-0">
                  <p-select size="small" appendTo="body" styleClass="w-60" [options]="recapChannelOptions()" optionLabel="name" optionValue="id"
                            [ariaLabel]="('settings.recaps.channels' | translate) + ' - ' + ('settings.recaps.' + key + '.title' | translate)"
                            [disabled]="!recapEnabled(key) || savingRules()"
                            [ngModel]="recapChannel()[key]" (ngModelChange)="setRecapChannel(key, $event)" />
                  <p-toggleswitch [inputId]="'recap-' + key" [ngModel]="recapEnabled(key)" [disabled]="savingRecaps()"
                                  (onChange)="setRecap(key, $event.checked)" />
                </div>
              </div>
            </div>
          }
        </div>
      </section>
      </p-tabpanel>
        </p-tabpanels>
      </p-tabs>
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
  private readonly userService = inject(UserService);

  protected tab = 'channels';
  protected readonly recapToggles = RECAP_TOGGLES;
  protected readonly savingRecaps = signal(false);

  /** An alert switched off above is never raised, so its rules are disabled. */
  protected alertOff(event?: string): boolean {
    return !!event && !isAlertEnabled(this.auth.user(), event);
  }

  protected readonly channels = signal<NotificationChannel[]>([]);
  protected readonly catalog = signal<NotificationCatalog>({categories: []});
  /** Recaps are linked to channels in their own tab, not through the delivery rules. */
  protected readonly routedCategories = computed(() => (this.catalog().categories ?? []).filter(c => c.key !== 'recaps'));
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

  protected recapEnabled(key: string): boolean {
    return isAlertEnabled(this.auth.user(), key);
  }

  protected setRecap(key: string, enabled: boolean): void {
    this.savingRecaps.set(true);
    this.userService.updateUserPreferences({[key]: enabled} as ModelsUserPreferences).subscribe({
      next: user => {
        this.auth.currentUser = user;
        this.savingRecaps.set(false);
        this.toast.showToastSuccess('settings.saved');
      },
      error: e => {
        this.savingRecaps.set(false);
        handleErrors(e, this.toast);
      },
    });
  }

  /** "In the app only" (no channel) then the channels. */
  protected readonly recapChannelOptions = computed(() => [
    {id: '', name: this.translate.instant('settings.recaps.in-app-only')},
    ...this.channels().map(c => ({id: c.id ?? '', name: c.name ?? ''})),
  ]);

  /** Per recap, the channel it is sent to ('' = in the app only): the one with an enabled rule on its event. */
  protected readonly recapChannel = computed(() => {
    const cells = this.cells();
    const ids = this.channels().map(c => c.id ?? '');
    return Object.fromEntries(RECAP_TOGGLES.map(key => [key, ids.find(id => {
      const v = cells[cellKey('event', `portfolio_${key}`, id)];
      return v && v !== 'inherit' && v !== 'off';
    }) ?? '']));
  });

  protected setRecapChannel(key: string, id: string): void {
    const cells = {...this.cells()};
    for (const c of this.channels()) {
      cells[cellKey('event', `portfolio_${key}`, c.id ?? '')] = c.id === id ? 'instant' : 'inherit';
    }
    this.cells.set(cells);
    this.saveRules();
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
