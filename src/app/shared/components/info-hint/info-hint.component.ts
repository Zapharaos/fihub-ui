import {ChangeDetectionStrategy, Component, input} from '@angular/core';
import {TranslatePipe} from "@ngx-translate/core";
import {Tooltip} from "primeng/tooltip";

/** Small "i" icon explaining a term on hover / focus (e.g. TWR, XIRR). `text` is a translation key. */
@Component({
  selector: 'app-info-hint',
  host: {class: 'inline whitespace-nowrap'},
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, Tooltip],
  template: `
    <!-- U+2060 (word joiner) keeps the icon on the line of the label -->&#8288;<i class="pi pi-info-circle !text-[11px] text-surface-400 hover:text-primary-500 cursor-help align-baseline ml-1 whitespace-nowrap" tabindex="0"
       [pTooltip]="text() | translate" tooltipPosition="top" [tooltipOptions]="{tooltipStyleClass: 'max-w-xs'}"
       [attr.aria-label]="text() | translate" role="img"></i>
  `,
})
export class InfoHintComponent {
  readonly text = input.required<string>();
}
