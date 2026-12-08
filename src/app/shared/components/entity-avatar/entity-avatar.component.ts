import {ChangeDetectionStrategy, Component, computed, input, signal} from '@angular/core';
import {avatarColor, initials} from '@shared/utils/avatar';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZES: Record<AvatarSize, string> = {
  xs: 'w-5 h-5 text-[9px]',
  sm: 'w-7 h-7 text-[10px]',
  md: 'w-9 h-9 text-xs',
  lg: 'w-11 h-11 text-sm',
  xl: 'w-14 h-14 text-base',
};

/**
 * Logo of an asset, broker or account: the image when available (and loadable),
 * else the initials on a deterministic color.
 */
@Component({
  selector: 'app-entity-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {class: 'inline-flex shrink-0'},
  template: `
    @if (src() && !failed()) {
      <img [src]="src()" [alt]="name() ?? ''" loading="lazy" (error)="failed.set(true)"
           class="object-contain bg-white ring-1 ring-surface-200 dark:ring-surface-700"
           [class]="sizeClass() + ' ' + shapeClass()" />
    } @else {
      <span aria-hidden="true" class="inline-flex items-center justify-center font-semibold text-white select-none tracking-tight"
            [class]="sizeClass() + ' ' + shapeClass()" [style.background-color]="color()">{{ text() }}</span>
    }
  `,
})
export class EntityAvatarComponent {
  readonly src = input<string | null | undefined>();
  readonly name = input<string | null | undefined>();
  /** Seed of the fallback color (defaults to the name). */
  readonly seed = input<string | null | undefined>();
  readonly size = input<AvatarSize>('sm');
  readonly shape = input<'circle' | 'rounded'>('circle');

  protected readonly failed = signal(false);
  protected readonly text = computed(() => initials(this.name()));
  protected readonly color = computed(() => avatarColor(this.seed() || this.name()));
  protected readonly sizeClass = computed(() => SIZES[this.size()]);
  protected readonly shapeClass = computed(() => this.shape() === 'circle' ? 'rounded-full' : 'rounded-lg');
}
