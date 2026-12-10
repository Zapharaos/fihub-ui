import {inject, Injectable} from '@angular/core';
import {Location} from '@angular/common';
import {NavigationEnd, NavigationStart, Router} from '@angular/router';
import {filter} from 'rxjs';

/**
 * In-app history, so that "back" actions return to the page the user actually came from
 * (and fall back to a parent page when the app was opened directly on a deep link).
 */
@Injectable({
  providedIn: 'root'
})
export class NavigationService {
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  /** URLs of the in-app history entries, current page last. */
  private readonly stack: string[] = [];
  private trigger: 'imperative' | 'popstate' | 'hashchange' = 'imperative';
  private replacing = false;

  constructor() {
    this.router.events.pipe(filter(e => e instanceof NavigationStart)).subscribe(e => {
      const start = e as NavigationStart;
      this.trigger = start.navigationTrigger ?? 'imperative';
      this.replacing = !!this.router.getCurrentNavigation()?.extras.replaceUrl;
    });
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(e => {
      const url = (e as NavigationEnd).urlAfterRedirects;
      if (this.trigger === 'popstate') {
        // Browser back / forward: back when the target is the previous entry, else forward
        if (this.stack.length > 1 && this.stack[this.stack.length - 2] === url) {
          this.stack.pop();
        } else {
          this.stack.push(url);
        }
      } else if (this.replacing && this.stack.length > 0) {
        this.stack[this.stack.length - 1] = url;
      } else {
        this.stack.push(url);
      }
    });
  }

  /** Whether there is an in-app page to go back to. */
  get canGoBack(): boolean {
    return this.stack.length > 1;
  }

  /** Goes back to the previous in-app page, or to `fallback` (replacing the current entry) when there is none. */
  back(fallback: string | unknown[]): Promise<boolean> {
    if (this.canGoBack) {
      this.location.back();
      return new Promise(resolve => {
        const sub = this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => {
          sub.unsubscribe();
          resolve(true);
        });
      });
    }
    const commands = Array.isArray(fallback) ? fallback : [fallback];
    return this.router.navigate(commands, {replaceUrl: true});
  }
}
