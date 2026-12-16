import {PublicHeaderComponent} from '@shared/components/public-header/public-header.component';
import {Component} from '@angular/core';
import {TranslatePipe} from '@ngx-translate/core';

@Component({
  selector: 'app-privacy',
  imports: [TranslatePipe, PublicHeaderComponent],
  templateUrl: './privacy.component.html',
  styleUrl: './privacy.component.scss'
})
export class PrivacyComponent {}
