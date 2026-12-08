export interface LayoutItem {
  label: string;
  icon?: string;
  route?: string;
  routeActiveExact?: boolean;
  items?: LayoutItem[];
  subItemsInvisible?: boolean;
  permission?: string;
  /** Shows a counter badge on the entry (fed by a service). */
  badge?: 'notifications';
}

/** A sidebar section: optional heading + its entries (permissions are applied per item). */
export interface LayoutGroup {
  id: string;
  /** i18n key of the heading. Omitted for the pinned top section. */
  label?: string;
  items: LayoutItem[];
}

/** Sidebar layout: main groups (scrollable) + bottom entries pinned above the profile footer. */
export interface LayoutNav {
  groups: LayoutGroup[];
  bottom?: LayoutItem[];
}
