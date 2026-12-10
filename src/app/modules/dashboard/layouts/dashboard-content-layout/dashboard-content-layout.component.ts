import {BackLinkDirective} from "@shared/directives/back-link.directive";
import {Component, Input, TemplateRef} from '@angular/core';
import {FormsModule} from "@angular/forms";
import { NgTemplateOutlet } from "@angular/common";
import {TableModule} from "primeng/table";
import {TranslatePipe} from "@ngx-translate/core";
import {RouterLink} from "@angular/router";

@Component({
    selector: 'app-dashboard-content-layout',
    imports: [BackLinkDirective, 
    FormsModule,
    TableModule,
    TranslatePipe,
    NgTemplateOutlet,
    RouterLink
],
    templateUrl: './dashboard-content-layout.component.html',
    styleUrl: './dashboard-content-layout.component.scss'
})
export class DashboardContentLayoutComponent {
  /** `section`: nested in a page that already has its own h1 (e.g. admin tabs). */
  @Input() level: 'page' | 'section' = 'page';
  @Input() title = "";
  @Input() subTitle = "";
  @Input() backRoute = "";
  @Input() backTitle = "";
  @Input() actionsTemplate!: TemplateRef<unknown>;
  @Input() contentTemplate!: TemplateRef<unknown>;
}
