import {Component, Input, TemplateRef, ChangeDetectionStrategy} from '@angular/core';
import { NgTemplateOutlet } from "@angular/common";

@Component({
  selector: 'app-panel',
  imports: [
    NgTemplateOutlet
],
  templateUrl: './panel.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './panel.component.scss'
})
export class PanelComponent {
  @Input() icon!: string;
  @Input() contentTemplate!: TemplateRef<unknown>;

  showPanel = false;

  onMouseEnter() {
    this.showPanel = true;
  }

  onMouseLeave() {
    this.showPanel = false;
  }
}
