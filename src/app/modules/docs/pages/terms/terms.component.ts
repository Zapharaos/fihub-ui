import {PublicHeaderComponent} from '@shared/components/public-header/public-header.component';
import {Component} from '@angular/core';
import {TranslatePipe} from '@ngx-translate/core';

@Component({
  selector: 'app-terms',
  imports: [TranslatePipe, PublicHeaderComponent],
  templateUrl: './terms.component.html',
  styleUrl: './terms.component.scss'
})
export class TermsComponent {}
