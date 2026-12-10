import {Directive, HostBinding, HostListener, inject, Input} from '@angular/core';
import {Router} from '@angular/router';
import {NavigationService} from '@shared/services/navigation.service';

/**
 * "Back" link: returns to the previous in-app page (like the browser back button),
 * or to the given parent route when the page was opened directly.
 * Usage: <a [appBackLink]="'/dashboard/transactions'">…</a>
 */
@Directive({
  selector: 'a[appBackLink]',
  standalone: true,
})
export class BackLinkDirective {
  private readonly navigation = inject(NavigationService);
  private readonly router = inject(Router);

  @Input({required: true}) appBackLink!: string | unknown[];

  /** Real href, so that middle-click / open in a new tab still work. */
  @HostBinding('attr.href') get href(): string {
    const commands = Array.isArray(this.appBackLink) ? this.appBackLink : [this.appBackLink];
    return this.router.serializeUrl(this.router.createUrlTree(commands));
  }

  @HostListener('click', ['$event'])
  onClick(event: MouseEvent): void {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    void this.navigation.back(this.appBackLink);
  }
}
