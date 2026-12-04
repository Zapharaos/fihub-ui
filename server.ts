import { APP_BASE_HREF } from '@angular/common';
import { CommonEngine } from '@angular/ssr/node';
import express from 'express';
import helmet from 'helmet';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import bootstrap from './src/main.server';
import { environment } from './src/environments/environment';

// The Express app is exported so that it can be used by serverless Functions.
export function app(): express.Express {
  const server = express();
  const serverDistFolder = dirname(fileURLToPath(import.meta.url));
  const browserDistFolder = resolve(serverDistFolder, '../browser');
  const indexHtml = join(serverDistFolder, 'index.server.html');

  const isProduction = process.env['NODE_ENV'] === 'production' || environment.production;

  // Hosts allowed to be used to build the SSR rendering URL (comma separated, e.g. "fihub.com,www.fihub.com")
  const allowedHosts = (process.env['ALLOWED_HOSTS'] || 'localhost,127.0.0.1')
    .split(',')
    .map((host) => host.trim().toLowerCase())
    .filter((host) => host.length > 0);
  const defaultHost = allowedHosts[0] ?? 'localhost';

  const commonEngine = new CommonEngine({ allowedHosts });

  let apiOrigin: string | undefined;
  try {
    apiOrigin = new URL(environment.apiUrl).origin;
  } catch {
    apiOrigin = undefined;
  }

  server.disable('x-powered-by');
  server.set('view engine', 'html');
  server.set('views', browserDistFolder);

  server.use(helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        formAction: ["'self'"],
        scriptSrc: ["'self'"],
        // PrimeNG themes and Angular inject inline styles
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:', ...(apiOrigin ? [apiOrigin] : [])],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'", ...(apiOrigin ? [apiOrigin] : [])],
        ...(isProduction ? { upgradeInsecureRequests: [] } : {}),
      },
    },
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    // HSTS only in production (served over HTTPS)
    strictTransportSecurity: isProduction ? { maxAge: 31536000, includeSubDomains: true } : false,
    // Allow cross-origin images coming from the API
    crossOriginEmbedderPolicy: false,
  }));

  // Serve static files from /browser
  server.use(express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }));

  // All regular routes use the Angular engine (Express 5 / path-to-regexp v8 wildcard syntax)
  server.get('/{*splat}', (req, res, next) => {
    const { protocol, originalUrl, baseUrl } = req;
    // Never trust the Host header blindly: only use it if it is in the allow-list
    const requestHost = (req.hostname || '').toLowerCase();
    const rawPort = req.get('host')?.split(':')[1];
    const port = rawPort && /^\d{1,5}$/.test(rawPort) ? rawPort : undefined;
    const host = allowedHosts.includes(requestHost)
      ? (port ? `${requestHost}:${port}` : requestHost)
      : defaultHost;

    commonEngine
      .render({
        bootstrap,
        documentFilePath: indexHtml,
        url: `${protocol}://${host}${originalUrl}`,
        publicPath: browserDistFolder,
        providers: [{ provide: APP_BASE_HREF, useValue: baseUrl }],
      })
      .then((html) => res.send(html))
      .catch((err) => next(err));
  });

  return server;
}

function run(): void {
  const port = process.env['PORT'] || 4000;

  // Start up the Node server
  const server = app();
  server.listen(port, () => {
    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

run();
