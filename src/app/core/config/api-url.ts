import {environment} from '../../../environments/environment';

/** Runtime configuration written by the SSR server in /config.js (see server.ts), before the app starts. */
interface FihubRuntimeConfig {
  apiUrl?: string;
}

declare global {
  interface Window {
    __FIHUB_CONFIG__?: FihubRuntimeConfig;
  }
}

/**
 * Origin of the API, resolved at runtime so that one image works for every installation:
 * 1. API_URL of the UI container (served in /config.js, or read directly by the SSR server)
 * 2. environment.apiUrl (development: http://localhost:8080)
 * 3. same origin as the UI (default in production: the reverse proxy routes /api to the backend)
 */
export function apiUrl(): string {
  const configured = typeof window !== 'undefined'
    ? window.__FIHUB_CONFIG__?.apiUrl
    : (globalThis as {process?: {env?: Record<string, string | undefined>}}).process?.env?.['API_URL'];

  const url = configured || environment.apiUrl;
  if (url) {
    return url.replace(/\/+$/, '');
  }
  return typeof window !== 'undefined' ? window.location.origin : '';
}
