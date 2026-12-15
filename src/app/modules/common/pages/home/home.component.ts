import {Component, inject, OnInit, PLATFORM_ID, signal} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Button } from 'primeng/button';
import {AuthService} from '@core/api';

@Component({
  selector: 'app-home',
  imports: [RouterLink, TranslatePipe, Button],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss'
})
export class HomeComponent implements OnInit {
  /** Hidden until the API confirms that signups are open */
  protected readonly signupEnabled = signal(false);

  private readonly platformId = inject(PLATFORM_ID);
  private readonly authService = inject(AuthService);

  ngOnInit(): void {
    // Prerendering has no API to call
    if (isPlatformBrowser(this.platformId)) {
      this.authService.authConfig().subscribe(config => this.signupEnabled.set(!!config.signup_enabled));
    }
  }
}
