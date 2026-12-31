// Part of the service worker, see vite.config.ts. After an update it reloads open
// pages once. Otherwise returning visitors would keep seeing the old, cached
// version until they reload the page themselves.

let isUpdate = false;

self.addEventListener('install', () => {
  isUpdate = Boolean(self.registration.active);
});

self.addEventListener('activate', (event) => {
  if (!isUpdate) return;

  event.waitUntil(
    self.clients
      .claim()
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then((pages) => {
        // Not awaited, because the reload in turn waits for this activation.
        pages.forEach((page) => page.navigate(page.url));
      }),
  );
});
