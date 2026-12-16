import {Component} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {Select} from 'primeng/select';
import {LanguageService} from '@shared/services/language.service';

@Component({
  selector: 'app-language-selector',
  imports: [Select, FormsModule],
  template: `
    <p-select
      [options]="languageService.languages"
      [ngModel]="languageService.language"
      (ngModelChange)="languageService.setLanguage($event)"
      optionLabel="name"
      ariaLabel="Language"
      appendTo="body"
      size="small"
      styleClass="w-full" />
  `,
})
export class LanguageSelectorComponent {
  constructor(protected languageService: LanguageService) {}
}
