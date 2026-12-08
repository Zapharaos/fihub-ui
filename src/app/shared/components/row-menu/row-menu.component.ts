import {ChangeDetectionStrategy, Component, input} from '@angular/core';
import {MenuItem} from 'primeng/api';
import {Button} from 'primeng/button';
import {Menu} from 'primeng/menu';
import {TranslatePipe} from '@ngx-translate/core';

/** Overflow ("kebab") menu of a table row; clicks don't reach the row (row click opens the detail). */
@Component({
  selector: 'app-row-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Button, Menu, TranslatePipe],
  template: `
    <p-menu #menu [model]="items()" [popup]="true" appendTo="body" />
    <p-button icon="pi pi-ellipsis-v" severity="secondary" [text]="true" [rounded]="true" size="small"
              [ariaLabel]="'actions.actions' | translate"
              (click)="$event.stopPropagation(); menu.toggle($event)" />
  `,
})
export class RowMenuComponent {
  readonly items = input.required<MenuItem[]>();
}
