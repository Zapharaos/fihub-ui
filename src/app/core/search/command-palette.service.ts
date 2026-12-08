import { Injectable, signal } from '@angular/core';

const RECENTS_KEY = 'fihub_cmd_recents';
const MAX_RECENTS = 5;

/**
 * Open/closed state and recent-command memory for the command palette.
 * Kept root-level so the sidebar trigger, the global shortcut and the palette
 * component all share one source of truth.
 */
@Injectable({ providedIn: 'root' })
export class CommandPaletteService {
  private readonly _isOpen = signal(false);
  readonly isOpen = this._isOpen.asReadonly();

  private readonly _recents = signal<readonly string[]>(this.read());
  /** Most-recently-run command ids, newest first. */
  readonly recents = this._recents.asReadonly();

  open(): void {
    this._isOpen.set(true);
  }

  close(): void {
    this._isOpen.set(false);
  }

  toggle(): void {
    this._isOpen.update((v) => !v);
  }

  /** Record a command as used, moving it to the front of the recents list. */
  record(id: string): void {
    const next = [id, ...this._recents().filter((x) => x !== id)].slice(0, MAX_RECENTS);
    this._recents.set(next);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
    }
  }

  private read(): string[] {
    if (typeof localStorage === 'undefined') {
      return [];
    }
    try {
      const parsed = JSON.parse(localStorage.getItem(RECENTS_KEY) ?? '[]');
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  }
}
