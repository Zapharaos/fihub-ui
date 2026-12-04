import { Component, ChangeDetectionStrategy } from '@angular/core';
import {
  DashboardContentLayoutComponent
} from "@modules/dashboard/layouts/dashboard-content-layout/dashboard-content-layout.component";
import {Button} from "primeng/button";
import {TranslatePipe} from "@ngx-translate/core";
import {RouterLink} from "@angular/router";

@Component({
    selector: 'app-overview',
    imports: [
        DashboardContentLayoutComponent,
        Button,
        TranslatePipe,
        RouterLink
    ],
    templateUrl: './overview.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './overview.component.scss'
})
export class OverviewComponent {

}
