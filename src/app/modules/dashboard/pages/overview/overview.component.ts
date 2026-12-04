import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ButtonModule } from 'primeng/button';

@Component({
    selector: 'app-overview',
    imports: [
        ButtonModule
    ],
    templateUrl: './overview.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './overview.component.scss'
})
export class OverviewComponent {

}
