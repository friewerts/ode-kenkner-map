import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { compress } from 'hono/compress';
import { etag } from 'hono/etag';
import { secureHeaders } from 'hono/secure-headers';
import { getShareImage } from './share-image.ts';
import type { Store } from './store.ts';

/** The API together with the built website in `directory`. */
export function createSite(api: Hono, store: Store, directory: string) {
  const html = readFileSync(join(directory, 'index.html'), 'utf8');
  const app = new Hono();

  app.use(
    compress(),
    etag(),
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        styleSrc: ["'self'", "'unsafe-inline'"],
      },
      crossOriginResourcePolicy: false, // Link previews show the image on other sites.
      strictTransportSecurity: 'max-age=31536000',
    }),
  );

  app.route('/', api);

  for (const path of ['/', '/index.html', '/verwalten']) {
    app.get(path, (c) => {
      // The version makes WhatsApp & co. fetch the new image after a change.
      const { version } = getShareImage(store.approved());
      c.header('Cache-Control', 'no-cache');
      return c.html(html.replace('/karte.png"', `/karte.png?v=${version}"`));
    });
  }

  app.use(
    serveStatic({
      root: directory,
      onFound: (file, c) => {
        // Names in assets/ contain a hash of the content.
        c.header('Cache-Control', file.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    }),
  );

  app.notFound((c) => c.text('Diese Seite gibt es nicht.', 404));

  return app;
}
