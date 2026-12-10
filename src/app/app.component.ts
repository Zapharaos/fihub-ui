import {Component, OnInit} from '@angular/core';
import {RouterOutlet} from '@angular/router';
import {ToastModule} from "primeng/toast";
import {ThemeService} from "@shared/services/theme.service";
import {ConfirmDialog} from "primeng/confirmdialog";
import {Button} from "primeng/button";
import {ReactiveFormsModule} from "@angular/forms";
import {LanguageService} from "@shared/services/language.service";
import {DateFormatService} from "@shared/services/date-format.service";
import {NavigationService} from "@shared/services/navigation.service";


@Component({
    selector: 'app-root',
    imports: [RouterOutlet, ToastModule, ConfirmDialog, Button, ReactiveFormsModule],
    templateUrl: './app.component.html',
    styleUrl: './app.component.scss'
})
export class AppComponent implements OnInit {

  constructor(
    private themeService: ThemeService,
    private languageService: LanguageService,
    private dateFormatService: DateFormatService,
    // Instantiated at boot so that it records the whole in-app history
    private navigationService: NavigationService,
  ) { }

  ngOnInit(){
    this.themeService.init();
    this.languageService.init();
    this.dateFormatService.init();
  };
}
