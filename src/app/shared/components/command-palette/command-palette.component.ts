import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';

import {
  Command,
  COMMAND_GROUP_LABEL,
  COMMAND_GROUP_ORDER,
  CommandPaletteService,
  CommandRegistryService,
  highlight,
  scoreText,
  Segment,
} from '@core/search';

/** A command resolved with its current-language label and searchable haystack. */
interface Entry {
  cmd: Command;
  label: string;
  haystack: string;
}

/** A rendered row flattened for keyboard nav. */
interface Item {
  key: string;
  icon: string;
  segments: Segment[];
  subtitle?: string;
  flatIndex: number;
  activate: () => void;
}

interface Section {
  headerKey: string;
  items: Item[];
}

interface View {
  sections: Section[];
  flat: Item[];
}

/**
 * Global command palette (Cmd/Ctrl+K, or "/"). Mounted once in the shell. Navigation and
 * action commands match instantly and offline.
 */
@Component({
  selector: 'app-command-palette',
  imports: [FormsModule, TranslatePipe, Dialog, InputText],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './command-palette.component.html',
  host: { '(document:keydown)': 'onGlobalKey($event)' },
})
export class CommandPaletteComponent {
  protected readonly palette = inject(CommandPaletteService);
  private readonly registry = inject(CommandRegistryService);
  private readonly translate = inject(TranslateService);

  protected readonly query = signal('');
  protected readonly activeIndex = signal(0);
  /** Bumped on language change so translated labels/keywords re-resolve. */
  private readonly langTick = signal(0);

  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  constructor() {
    this.translate.onLangChange.subscribe(() => this.langTick.update((v) => v + 1));

    // Reset and focus whenever the palette opens.
    effect(() => {
      if (this.palette.isOpen()) {
        this.query.set('');
        this.activeIndex.set(0);
        setTimeout(() => this.searchInput()?.nativeElement.focus(), 0);
      }
    });

    // Keep the active row within bounds as the result list shrinks.
    effect(() => {
      const count = this.view().flat.length;
      if (this.activeIndex() >= count) {
        this.activeIndex.set(Math.max(0, count - 1));
      }
    });
  }

  private readonly entries = computed<Entry[]>(() => {
    this.langTick();
    return this.registry.visible().map((cmd) => {
      const label = cmd.label ?? this.translate.instant(cmd.labelKey ?? '');
      const keywords = cmd.keywordsKey ? this.translate.instant(cmd.keywordsKey) : '';
      const haystack = `${label} ${keywords} ${cmd.universalKeywords ?? ''}`;
      return { cmd, label, haystack };
    });
  });

  protected readonly view = computed<View>(() => {
    const query = this.query().trim();
    const sections = this.staticSections(query);

    const flat: Item[] = [];
    for (const section of sections) {
      for (const item of section.items) {
        item.flatIndex = flat.length;
        flat.push(item);
      }
    }
    return { sections, flat };
  });

  /** Sections built from the in-memory command registry. */
  private staticSections(query: string): Section[] {
    const entries = this.entries();
    const sections: Section[] = [];

    if (!query) {
      const byId = new Map(entries.map((e) => [e.cmd.id, e]));
      const recents = this.palette
        .recents()
        .map((id) => byId.get(id))
        .filter((e): e is Entry => !!e);
      if (recents.length) {
        sections.push({ headerKey: 'cmd.recent', items: recents.map((e) => this.commandItem(e, '')) });
      }
      for (const group of COMMAND_GROUP_ORDER) {
        const items = entries.filter((e) => e.cmd.group === group).map((e) => this.commandItem(e, ''));
        if (items.length) {
          sections.push({ headerKey: COMMAND_GROUP_LABEL[group], items });
        }
      }
      return sections;
    }

    const scored = entries
      .map((e) => ({ e, score: scoreText(query, e.haystack) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
    for (const group of COMMAND_GROUP_ORDER) {
      const items = scored
        .filter((x) => x.e.cmd.group === group)
        .map((x) => this.commandItem(x.e, query));
      if (items.length) {
        sections.push({ headerKey: COMMAND_GROUP_LABEL[group], items });
      }
    }
    return sections;
  }

  private commandItem(entry: Entry, query: string): Item {
    return {
      key: entry.cmd.id,
      icon: entry.cmd.icon,
      segments: highlight(entry.label, query),
      flatIndex: 0,
      activate: () => this.runCommand(entry.cmd),
    };
  }

  protected onQuery(value: string): void {
    this.query.set(value);
    this.activeIndex.set(0);
  }

  protected onVisibleChange(visible: boolean): void {
    if (!visible) {
      this.palette.close();
    }
  }

  protected activate(item: Item): void {
    item.activate();
  }

  private runCommand(cmd: Command): void {
    this.palette.record(cmd.id);
    this.palette.close();
    cmd.run();
  }

  protected onKeydown(event: KeyboardEvent): void {
    const flat = this.view().flat;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.activeIndex.update((i) => Math.min(flat.length - 1, i + 1));
        this.scrollActiveIntoView();
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.activeIndex.update((i) => Math.max(0, i - 1));
        this.scrollActiveIntoView();
        break;
      case 'Enter': {
        event.preventDefault();
        const item = flat[this.activeIndex()];
        if (item) {
          item.activate();
        }
        break;
      }
      case 'Escape':
        event.preventDefault();
        this.palette.close();
        break;
    }
  }

  protected onGlobalKey(event: KeyboardEvent): void {
    if ((event.key === 'k' || event.key === 'K') && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      this.palette.toggle();
      return;
    }
    if (event.key === '/' && !this.palette.isOpen() && !this.isTypingTarget(event.target)) {
      event.preventDefault();
      this.palette.open();
    }
  }

  private isTypingTarget(target: EventTarget | null): boolean {
    const el = target as HTMLElement | null;
    if (!el) {
      return false;
    }
    return (
      el.tagName === 'INPUT' ||
      el.tagName === 'TEXTAREA' ||
      el.tagName === 'SELECT' ||
      el.isContentEditable
    );
  }

  private scrollActiveIntoView(): void {
    setTimeout(() =>
      document.querySelector('[data-cmd-active="true"]')?.scrollIntoView({ block: 'nearest' }),
    );
  }
}
