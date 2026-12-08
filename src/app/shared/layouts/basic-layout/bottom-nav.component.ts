import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { CommandPaletteService } from '@core/search';
import { LayoutItem } from '@shared/models/layout-item';
import { InboxService } from '@shared/services/inbox.service';

/**
 * Mobile-only bottom tab bar: the primary features plus a search action,
 * icon + tiny label. Secondary navigation and profile live in the topbar burger
 * menu. Hidden at `md`+ where the sidebar takes over.
 */
@Component({
  selector: 'app-bottom-nav',
  imports: [RouterLink, RouterLinkActive, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bottom-nav.component.html',
})
export class BottomNavComponent {
  protected readonly palette = inject(CommandPaletteService);
  protected readonly inbox = inject(InboxService);

  /** Primary tabs (already filtered by permissions). */
  readonly items = input.required<readonly LayoutItem[]>();
}
