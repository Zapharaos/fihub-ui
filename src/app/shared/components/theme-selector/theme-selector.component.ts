import {Component} from '@angular/core';
import {TranslatePipe} from '@ngx-translate/core';
import {ThemePreference, ThemeService} from '@shared/services/theme.service';

@Component({
  selector: 'app-theme-selector',
  imports: [TranslatePipe],
  template: `
    <div class="inline-flex p-0.5 rounded-lg bg-surface-100 dark:bg-surface-800" role="group">
      @for (opt of options; track opt.value) {
        <button type="button"
          (click)="theme.set(opt.value)"
          [attr.aria-pressed]="theme.preference() === opt.value"
          [attr.aria-label]="opt.label | translate"
          [title]="opt.label | translate"
          class="flex items-center justify-center w-7 h-7 rounded-md text-xs transition-colors"
          [class]="theme.preference() === opt.value
            ? 'bg-surface-0 dark:bg-surface-700 text-surface-900 dark:text-surface-0 shadow-sm'
            : 'text-surface-500 dark:text-surface-400 hover:text-surface-700 dark:hover:text-surface-200'">
          <i [class]="opt.icon" class="!text-xs"></i>
        </button>
      }
    </div>
  `,
})
export class ThemeSelectorComponent {
  protected readonly options: {value: ThemePreference; icon: string; label: string}[] = [
    {value: 'light', icon: 'pi pi-sun', label: 'settings.theme.light'},
    {value: 'dark', icon: 'pi pi-moon', label: 'settings.theme.dark'},
    {value: 'system', icon: 'pi pi-desktop', label: 'settings.theme.system'},
  ];
  constructor(protected theme: ThemeService) {}
}
