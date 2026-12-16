> [!IMPORTANT]
> **This repository has moved to [Zapharaos/fihub](https://github.com/Zapharaos/fihub)**, which holds the backend, the web app and the deployment files in one place. This repository is kept read-only for its history; open issues and pull requests on the new repository.

![GitHub Release](https://img.shields.io/github/v/release/zapharaos/fihub-ui)
![GitHub Actions Workflow Status](https://img.shields.io/github/actions/workflow/status/zapharaos/fihub-ui/angular.yml)
![GitHub License](https://img.shields.io/github/license/zapharaos/fihub-ui)

# fihub-ui

The web app of Fihub, a self-hosted portfolio tracker. It brings together the transactions of all your brokers, banks,
crypto platforms and wallets, then shows the value, performance, allocation and tax summaries of your wealth.

Built with Angular 21 and server-side rendering (SSR). It needs the [Fihub backend](https://github.com/Zapharaos/fihub-backend).

## Self-hosting

The easiest way to run the whole app (backend, database and this UI) is the Docker Compose setup of the backend:
see [fihub-backend/deploy](https://github.com/Zapharaos/fihub-backend/tree/main/deploy). The UI image is
`ghcr.io/zapharaos/fihub-ui`, listening on port `4000`.

### API URL

The Docker image contains no URL. The API URL is read when the container starts:

| `API_URL` | Behaviour |
|---|---|
| empty (default) | The UI calls the API on its own origin (`https://your-domain/api/...`). Your reverse proxy routes `/api` to the backend. |
| `https://api.example.com` | The API has its own domain. Also allow the UI origin in the backend CORS (`FIHUB_CORS_ALLOWED_ORIGIN`). |

With `API_PROXY_TARGET=http://<backend>:8080`, the SSR server forwards `/api` to the backend itself: one port serves
the whole app, no reverse proxy rule needed.

The SSR server serves this value to the browser in `/config.js`. An invalid value stops the container at startup with
an explicit error.

Other runtime variables (`NODE_ENV`, `PORT`, `ALLOWED_HOSTS`) are described in [.env.example](.env.example).

## Development

Prerequisites: Node.js and npm (a version supported by Angular 21), and a running Fihub API (by default on
`http://localhost:8080`, see `src/environments/environment.ts`).

```bash
npm install
npm start        # dev server on http://localhost:4200, reloads on every change
```

| Command | Purpose |
|---|---|
| `npm run build` | Production build into `dist/` |
| `npm run serve:ssr:fihub-ui` | Serves the production build with SSR |
| `npm test` | Unit tests (Jest) |
| `npm run lint` | ESLint |

The API client in `src/app/core/api` is generated from the backend Swagger spec: never edit it by hand. See the
backend README to regenerate it.

## User guide

The user guide lives in [docs/user-guide](docs/user-guide/README.md) and is also shown in the app under **Help**
(`/help`). English is the main version; a French translation is in [docs/user-guide/fr](docs/user-guide/fr/README.md).

## License

See [LICENSE](LICENSE).
