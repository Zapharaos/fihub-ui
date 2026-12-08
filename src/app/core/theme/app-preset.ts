import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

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
});
