# FihubUi

## Documentation utilisateur

Le guide utilisateur (en français) se trouve dans [docs/user-guide/](docs/user-guide/README.md).

This project was generated with [Angular CLI](https://github.com/angular/angular-cli) version 18.2.12.

## Development server

Run `ng serve` for a dev server. Navigate to `http://localhost:4200/`. The application will automatically reload if you change any of the source files.

## Code scaffolding

Run `ng generate component component-name` to generate a new component. You can also use `ng generate directive|pipe|service|class|guard|interface|enum|module`.

## Build

Run `ng build` to build the project. The build artifacts will be stored in the `dist/` directory.

## Running unit tests

Run `ng test` to execute the unit tests via [Karma](https://karma-runner.github.io).

## Running end-to-end tests

Run `ng e2e` to execute the end-to-end tests via a platform of your choice. To use this command, you need to first add a package that implements end-to-end testing capabilities.

## Further help

To get more help on the Angular CLI use `ng help` or go check out the [Angular CLI Overview and Command Reference](https://angular.io/cli) page.

## Self-hosting: API URL

The Docker image contains no URL. The API URL is read when the container starts:

| `API_URL` | Behaviour |
|---|---|
| empty (default) | The UI calls the API on its own origin (`https://your-domain/api/...`). Your reverse proxy routes `/api` to the backend. |
| `https://api.example.com` | The API has its own domain. Also allow the UI origin in the backend CORS (`FIHUB_CORS_ALLOWED_ORIGIN`). |

With `API_PROXY_TARGET=http://<backend>:8080`, the SSR server forwards `/api` to the backend itself: one port serves the whole app, no reverse proxy rule needed.

The SSR server serves this value to the browser in `/config.js`. An invalid value stops the container at startup with an explicit error.
