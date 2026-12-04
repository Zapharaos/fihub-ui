import {Component, Input, TemplateRef, ChangeDetectionStrategy} from '@angular/core';
import {Button} from "primeng/button";
import {FormsModule} from "@angular/forms";
import { NgTemplateOutlet } from "@angular/common";
import {TableModule} from "primeng/table";
import {TranslatePipe} from "@ngx-translate/core";
import {RouterLink} from "@angular/router";

@Component({
    selector: 'app-dashboard-content-layout',
    imports: [
    FormsModule,
    TableModule,
    TranslatePipe,
    NgTemplateOutlet,
    Button,
    RouterLink
],
    templateUrl: './dashboard-content-layout.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './dashboard-content-layout.component.scss'
})
export class DashboardContentLayoutComponent {
  @Input() title = "";
  @Input() subTitle = "";
  @Input() backRoute = "";
  @Input() backTitle = "";
  @Input() actionsTemplate!: TemplateRef<unknown>;
  @Input() contentTemplate!: TemplateRef<unknown>;
}
