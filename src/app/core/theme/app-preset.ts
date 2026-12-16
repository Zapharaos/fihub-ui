import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

/** Shared tokens of the popup menus. */
function popupMenuTokens() {
  return {
    root: {borderRadius: '0.75rem', shadow: '0 10px 30px -8px rgb(0 0 0 / 0.25), 0 2px 6px -2px rgb(0 0 0 / 0.12)'},
    list: {padding: '0.375rem', gap: '2px'},
    item: {padding: '0.5rem 0.75rem', borderRadius: '0.5rem', gap: '0.625rem', icon: {size: '0.875rem'}},
    separator: {borderColor: '{content.border.color}'},
  };
}

/**
 * Fihub's PrimeNG theme: the Aura base preset with an explicit indigo/violet primary (original Fihub identity)
 * palette. Aura already maps `primary.color` to `{primary.500}` (light) /
 * `{primary.400}` (dark), so overriding the ramp re-themes the whole UI.
 */
export const AppPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '#f7f7fe',
      100: '#dadafc',
      200: '#bcbdf9',
      300: '#9ea0f6',
      400: '#8183f4',
      500: '#6366f1',
      600: '#5457cd',
      700: '#4547a9',
      800: '#363885',
      900: '#282960',
      950: '#191a3c',
    },
  },
  // Popup menus (⋯ row menus, split button dropdowns, context menus): roomier rows, rounder corners, softer icons
  components: {
    menu: popupMenuTokens(),
    tieredmenu: popupMenuTokens(),
    contextmenu: popupMenuTokens(),
  },
});
