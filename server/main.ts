import { serve } from '@hono/node-server';
import { createApi } from './api.ts';
import { createNotifier } from './notify.ts';
import { createSite } from './site.ts';
import { openStore } from './store.ts';

const { PORT = '3000', PROXIES = '0', NTFY_URL } = process.env;

const store = openStore();
const notify = createNotifier(NTFY_URL, store.countPending);
const api = createApi(store, { onSubmit: notify, proxies: Number(PROXIES) });

const server = serve({ fetch: createSite(api, store, 'dist').fetch, port: Number(PORT) }, ({ port }) => {
  console.log(`Listening on port ${port}, ${store.approved().length} addresses, ${store.countPending()} waiting.`);
  if (!store.getPasswordHash()) console.warn('No password yet, create one with: node server/cli.ts password');
});

// Reminds of entries that came in right before a restart.
if (store.countPending()) notify();

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => {
    const exit = () => {
      store.close();
      process.exit();
    };
    server.close(exit);
    setTimeout(exit, 5000).unref(); // Do not wait for idle connections.
  });
}
