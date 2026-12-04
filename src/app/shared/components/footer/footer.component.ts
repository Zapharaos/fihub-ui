import { Component, ChangeDetectionStrategy } from '@angular/core';
import {Button} from "primeng/button";
import {TranslatePipe} from "@ngx-translate/core";
import {RouterLink} from "@angular/router";

@Component({
    selector: 'app-footer',
  imports: [
    Button,
    TranslatePipe,
    RouterLink
  ],
    templateUrl: './footer.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './footer.component.scss'
})
export class FooterComponent {
  protected readonly logoPath = "assets/svg/logo-initial.svg";
}
