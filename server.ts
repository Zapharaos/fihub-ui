import { APP_BASE_HREF } from '@angular/common';
import { CommonEngine } from '@angular/ssr/node';
import express from 'express';
import helmet from 'helmet';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { request as httpRequest } from 'node:http';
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

  // API URL, read at startup (empty = same origin as the UI, the reverse proxy routes /api to the backend)
  const apiUrl = (process.env['API_URL'] || environment.apiUrl || '').trim().replace(/\/+$/, '');
  let apiOrigin: string | undefined;
  try {
    apiOrigin = apiUrl ? new URL(apiUrl).origin : undefined;
  } catch {
    console.error(`Invalid API_URL "${apiUrl}": expected an absolute URL such as https://api.example.com`);
    process.exit(1);
  }

  server.disable('x-powered-by');

  // Optional built-in proxy: forwards /api to the backend, so that a single port serves the whole app
  // (API_PROXY_TARGET, e.g. http://fihub:8080). Without it, a reverse proxy must route /api to the backend.
  const apiProxyTarget = (process.env['API_PROXY_TARGET'] || '').trim();
  if (apiProxyTarget) {
    let target: URL;
    try {
      target = new URL(apiProxyTarget);
      if (target.protocol !== 'http:') throw new Error('http only');
    } catch {
      console.error(`Invalid API_PROXY_TARGET "${apiProxyTarget}": expected an http URL such as http://fihub:8080`);
      process.exit(1);
    }
    server.use('/api', (req, res) => {
      // Append the peer address, like any proxy (the backend counts trusted proxies from the right)
      const forwardedFor = req.headers['x-forwarded-for'];
      const peer = req.socket.remoteAddress ?? '';
      const headers = {
        ...req.headers,
        'x-forwarded-for': forwardedFor ? `${forwardedFor}, ${peer}` : peer,
        'x-forwarded-proto': req.headers['x-forwarded-proto'] ?? req.protocol,
        'x-forwarded-host': req.headers['x-forwarded-host'] ?? req.headers.host,
      };
      const upstream = httpRequest({
        hostname: target.hostname,
        port: target.port || 80,
        method: req.method,
        path: req.originalUrl,
        headers,
      }, (response) => {
        res.writeHead(response.statusCode ?? 502, response.headers);
        response.pipe(res);
      });
      upstream.on('error', (err) => {
        console.error(`API proxy error: ${err.message}`);
        if (res.headersSent) {
          res.destroy();
        } else {
          res.status(502).end();
        }
      });
      req.pipe(upstream);
    });
  }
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
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        // https: the admin may set an external image (e.g. the SSO provider icon)
        imgSrc: ["'self'", 'data:', 'blob:', 'https:', ...(apiOrigin ? [apiOrigin] : [])],
        fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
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

  // Runtime configuration of the browser app (see src/app/core/config/api-url.ts), never cached
  const runtimeConfig = `window.__FIHUB_CONFIG__ = ${JSON.stringify({apiUrl: apiOrigin ? apiUrl : ''})};\n`;
  server.get('/config.js', (_req, res) => {
    res.type('application/javascript').set('Cache-Control', 'no-store').send(runtimeConfig);
  });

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
        // No critical CSS inlining: it loads the stylesheet through an onload handler, blocked by the CSP
        inlineCriticalCss: false,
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
