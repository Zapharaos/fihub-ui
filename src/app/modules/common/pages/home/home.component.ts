import {PublicHeaderComponent} from '@shared/components/public-header/public-header.component';
import {Component, inject, OnInit, PLATFORM_ID, signal} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Button, ButtonDirective, ButtonIcon, ButtonLabel } from 'primeng/button';
import {AuthService} from '@core/api';

@Component({
  selector: 'app-home',
  imports: [PublicHeaderComponent, RouterLink, TranslatePipe, Button, ButtonDirective, ButtonIcon, ButtonLabel],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss'
})
export class HomeComponent implements OnInit {
  protected readonly repoUrl = 'https://github.com/Zapharaos/fihub-backend';
  protected readonly features = [
    {key: 'portfolio', icon: 'pi-chart-line'},
    {key: 'sync', icon: 'pi-sync'},
    {key: 'imports', icon: 'pi-upload'},
    {key: 'simulation', icon: 'pi-sliders-h'},
    {key: 'tax', icon: 'pi-file'},
    {key: 'security', icon: 'pi-shield'},
  ];
  protected readonly privacyPoints = ['own-server', 'no-tracking', 'open-code', 'export'];
  protected readonly installCommands = [
    'git clone https://github.com/Zapharaos/fihub-backend.git && cd fihub-backend',
    'cp .env.example .env   # set FIHUB_JWT_SIGNING_KEY and FIHUB_INTERNAL_SERVICE_TOKEN',
    'docker compose --profile monolith up -d',
  ].join('\n');
  protected readonly copied = signal(false);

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

  protected copy(): void {
    navigator.clipboard?.writeText(this.installCommands).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    });
  }
}
