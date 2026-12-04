import {Component, Input, ChangeDetectionStrategy} from '@angular/core';
import {TranslatePipe} from "@ngx-translate/core";
import { NgClass } from "@angular/common";
import {RadioButton} from "primeng/radiobutton";
import {FormGroup, FormsModule, ReactiveFormsModule} from "@angular/forms";
import {Message} from "primeng/message";
import {FormService} from "@shared/services/form.service";

export interface RadioCardItem {
  key: string;
  name: string;
  icon?: string;
  detail?: string;
}

@Component({
    selector: 'app-radio-cards',
    imports: [
    TranslatePipe,
    NgClass,
    RadioButton,
    FormsModule,
    ReactiveFormsModule,
    Message
],
    templateUrl: './radio-cards.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './radio-cards.component.scss'
})
export class RadioCardsComponent {

  @Input() fieldLabel?: string;
  @Input() items!: RadioCardItem[];
  @Input() form!: FormGroup;
  @Input() control!: string;
  @Input() controlError!: string;

  constructor(
    protected formService: FormService
  ) { }

  activate(item: RadioCardItem) {
    this.form.get(this.control)?.setValue(item)
  }

  isActive(item: RadioCardItem): boolean {
    return this.form.get(this.control)?.value.key === item.key;
  }
}
