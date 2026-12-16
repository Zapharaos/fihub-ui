# 14. Running the UI locally

The UI is an Angular application (with server-side rendering). It needs the Fihub API, expected by default at `http://localhost:8080` (see `src/environments/environment.ts`).

## Prerequisites
- Node.js and npm (a version compatible with Angular 21).
- A reachable Fihub API instance.

## Start

```bash
npm install
npm start          # same as ng serve
```

Then open http://localhost:4200/; the app reloads on every change.

## Other commands

| Command | Purpose |
|---|---|
| `npm run build` | Production build into `dist/` |
| `npm run serve:ssr:fihub-ui` | Serves the build with server-side rendering |
| `npm test` | Unit tests (Jest) |
| `npm run lint` | ESLint analysis |

To point to another API, change `apiUrl` in `src/environments/environment.ts` (or `environment.prod.ts` for production).
