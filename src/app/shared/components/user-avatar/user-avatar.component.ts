import {ChangeDetectionStrategy, Component, computed, input} from '@angular/core';

/**
 * Round avatar for any user: shows the given image `url` when there is one, otherwise
 * the user's initials, then a generic user icon. (The API only exposes the current
 * user's avatar, so other users' avatars fall back to their initials.)
 */
@Component({
  selector: 'app-user-avatar',
  // The host must not be an inline box: its inline-flex child would sit on the
  // baseline and add descender space, knocking stacked avatars out of alignment.
  host: {class: 'inline-flex'},
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './user-avatar.component.html',
})
export class UserAvatarComponent {
  readonly name = input<string>('');
  /** Image URL (e.g. an object URL for the current user's avatar), if any. */
  readonly url = input<string | null | undefined>(null);
  /** Tailwind sizing (dimensions + font size) for the circle. */
  readonly sizeClass = input('w-7 h-7 text-[11px]');

  /** Up to two uppercase initials derived from the display name, or '' if none. */
  protected readonly initials = computed(() =>
    this.name()
      .split(/\s+/)
      .filter((p) => p.length > 0)
      .slice(0, 2)
      .map((p) => p[0])
      .join('')
      .toUpperCase(),
  );
}
