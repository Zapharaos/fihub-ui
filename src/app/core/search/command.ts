/**
 * A single entry of the command palette: either a navigation target or an action.
 *
 * Human-readable text lives in i18n (`labelKey` / `keywordsKey`), never here, so
 * the palette works in every registered language. `universalKeywords` is the one
 * exception — language-independent tokens (e.g. "mcp api") matched in any language.
 * Mirrors flav-ui's command model.
 */
export interface Command {
  /** Stable identifier (also the recents key and i18n sub-key). */
  id: string;
  /** Which section the command appears under. */
  group: CommandGroup;
  /** PrimeIcons class, e.g. `pi pi-shopping-bag`. */
  icon: string;
  /** i18n key resolving to the displayed label. Mutually exclusive with `label`. */
  labelKey?: string;
  /** Static, non-translated label (used for language switches whose name is native). */
  label?: string;
  /** i18n key resolving to space-separated keywords, in the current language. */
  keywordsKey?: string;
  /** Extra tokens matched regardless of language (technical/latin terms, codes). */
  universalKeywords?: string;
  /** Visibility predicate (permissions, current state). Absent = always visible. */
  when?: () => boolean;
  /** Runs the command (navigate or side-effect). */
  run: () => void;
}

export type CommandGroup = 'nav' | 'settings' | 'actions' | 'admin';

/** Display order of the sections. */
export const COMMAND_GROUP_ORDER: readonly CommandGroup[] = ['nav', 'settings', 'actions', 'admin'];

/** i18n key of each group's header. */
export const COMMAND_GROUP_LABEL: Record<CommandGroup, string> = {
  nav: 'cmd.group.nav',
  settings: 'cmd.group.settings',
  actions: 'cmd.group.actions',
  admin: 'cmd.group.admin',
};
