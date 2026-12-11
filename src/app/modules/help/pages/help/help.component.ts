import {Component, computed, inject, PLATFORM_ID, signal} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';
import {HttpClient} from '@angular/common/http';
import {Subscription} from 'rxjs';
import {ActivatedRoute, Router, RouterLink, RouterLinkActive} from '@angular/router';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {TranslatePipe, TranslateService} from '@ngx-translate/core';
import {Marked} from 'marked';
import {HELP_BASE_ROUTE, HELP_CHAPTERS, helpAssetUrl, rewriteHelpLink} from '../../help-chapters';

@Component({
  selector: 'app-help',
  imports: [RouterLink, RouterLinkActive, TranslatePipe],
  templateUrl: './help.component.html',
  styleUrl: './help.component.scss',
})
export class HelpComponent {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly marked = new Marked({
    gfm: true,
    walkTokens: token => {
      if (token.type === 'link') {
        token.href = rewriteHelpLink(token.href);
      }
    },
  });

  protected readonly base = HELP_BASE_ROUTE;
  protected readonly chapters = HELP_CHAPTERS;
  protected readonly slug = signal(HELP_CHAPTERS[0].slug);
  protected readonly index = computed(() => Math.max(0, this.chapters.findIndex(c => c.slug === this.slug())));
  protected readonly current = computed(() => this.chapters[this.index()]);
  protected readonly previous = computed(() => this.chapters[this.index() - 1]);
  protected readonly next = computed(() => this.chapters[this.index() + 1]);
  protected readonly html = signal('');
  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  private request?: Subscription;

  constructor() {
    inject(ActivatedRoute).paramMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const page = params.get('page');
      const chapter = this.chapters.find(c => c.slug === page);
      if (page && !chapter) {
        void this.router.navigate([this.base]);
        return;
      }
      this.slug.set(chapter?.slug ?? this.chapters[0].slug);
      this.load();
    });
    // Reload the current page in the newly selected language.
    this.translate.onLangChange.pipe(takeUntilDestroyed()).subscribe(() => this.load());
  }

  private load(): void {
    if (!this.isBrowser) {
      return;
    }
    this.loading.set(true);
    this.error.set(false);
    // Cancel any in-flight request so a slower, stale response never overwrites the current page.
    this.request?.unsubscribe();
    this.request = this.http.get(helpAssetUrl(this.current().file, this.translate.getCurrentLang()), {responseType: 'text'}).subscribe({
      next: md => {
        // A missing asset falls back to the SPA's index.html: never render the app inside itself.
        if (/^\s*<!doctype html|^\s*<html/i.test(md)) {
          this.error.set(true);
          this.loading.set(false);
          return;
        }
        // Bound via [innerHTML]: Angular's DomSanitizer strips unsafe markup.
        this.html.set(this.marked.parse(md, {async: false}));
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }

  /** Routes internal links rendered from markdown through the Angular router. */
  protected onContentClick(event: MouseEvent): void {
    const anchor = (event.target as HTMLElement).closest('a');
    const href = anchor?.getAttribute('href');
    if (!href || event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) {
      return;
    }
    if (href.startsWith('/') && !href.startsWith('//')) {
      event.preventDefault();
      void this.router.navigateByUrl(href);
    }
  }
}
