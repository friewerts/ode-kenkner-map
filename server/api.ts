import { getConnInfo } from '@hono/node-server/conninfo';
import { Hono } from 'hono';
import type { Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { MAX_NAME_LENGTH, mapData } from '../shared/map.ts';
import type { Address } from '../shared/map.ts';
import { requireSession, signIn, signOut } from './auth.ts';
import { getShareImage } from './share-image.ts';
import type { Store } from './store.ts';

const HOUR = 60 * 60 * 1000;
/** Per visitor. */
const MAX_ENTRIES_PER_HOUR = 50;
const MAX_PENDING = 200;

interface ApiOptions {
  /** Gets called for every new entry that waits for approval. */
  onSubmit?: () => void;
  /** Number of proxies in front of the server that append to X-Forwarded-For. */
  proxies?: number;
}

const [[south, west], [north, east]] = mapData.bounds;

/** Returns the reason if something is wrong with the input. */
function parseAddress(id: unknown, input: { name?: unknown; lat?: unknown; lng?: unknown }): Address | string {
  const { name, lat, lng } = input;
  if (typeof id !== 'string' || !/^[\w-]{1,36}$/.test(id)) return 'Die Kennung ist ungültig.';
  if (typeof name !== 'string' || !name.trim()) return 'Der Name fehlt.';
  if (name.length > MAX_NAME_LENGTH) return `Der Name darf höchstens ${MAX_NAME_LENGTH} Zeichen haben.`;
  if (typeof lat !== 'number' || typeof lng !== 'number') return 'Die Position fehlt.';
  if (!(lat > south && lat < north && lng > west && lng < east)) return 'Das liegt außerhalb der Karte.';
  return { id, name: name.replace(/\s+/g, ' ').trim(), lat, lng };
}

const readBody = async (c: Context) => Object(await c.req.json().catch(() => null));

function clientAddress(c: Context, proxies: number) {
  // Whatever visitors send themselves comes first, each proxy appends the address it sees.
  const forwarded = c.req.header('X-Forwarded-For')?.split(',') ?? [];
  return (proxies && forwarded.at(-proxies)?.trim()) || getConnInfo(c).remote.address;
}

export function createApi(store: Store, { onSubmit, proxies = 0 }: ApiOptions = {}) {
  const app = new Hono();
  const submissions = new Map<string | undefined, number>();
  setInterval(() => submissions.clear(), HOUR).unref();

  app.use('/api/*', bodyLimit({ maxSize: 10_000 }), async (c, next) => {
    await next();
    c.header('Cache-Control', 'no-store');
  });

  app.get('/api/health', (c) => c.json({ pending: store.countPending() }));

  /** What is on the map. `own` are the entries made on this device, which may still be waiting. */
  app.get('/api/addresses', (c) => {
    const own = (c.req.query('own')?.split(',') ?? []).map(store.find);
    return c.json([...store.approved(), ...own.filter((entry) => entry && !entry.isApproved)]);
  });

  app.post('/api/addresses', async (c) => {
    const body = await readBody(c);
    const address = parseAddress(body.id, body);
    if (typeof address === 'string') return c.json({ message: address }, 400);

    const client = clientAddress(c, proxies);
    const count = (submissions.get(client) ?? 0) + 1;
    submissions.set(client, count);
    if (count > MAX_ENTRIES_PER_HOUR || store.countPending() >= MAX_PENDING) {
      return c.json({ message: 'Gerade sind es zu viele Einträge. Versuch es später noch einmal.' }, 429);
    }

    store.submit(address);
    onSubmit?.();
    return c.body(null, 201);
  });

  app.post('/api/session', async (c) => {
    const { password } = await readBody(c);
    if (typeof password === 'string' && (await signIn(c, store, password))) return c.body(null, 204);
    return c.json({ message: 'Das Passwort stimmt nicht.' }, 401);
  });

  app.delete('/api/session', (c) => {
    signOut(c);
    return c.body(null, 204);
  });

  // Every answer contains the new list. Other websites cannot send these requests, because
  // browsers ask for permission first (CORS), which is never granted.
  app.use('/api/admin/*', requireSession(store));

  app.get('/api/admin/addresses', (c) => c.json(store.all()));

  /** Changes the given values, or adds an address. */
  app.patch('/api/admin/addresses/:id', async (c) => {
    const id = c.req.param('id');
    const entry = { ...store.find(id), ...(await readBody(c)) };
    const address = parseAddress(id, entry);
    if (typeof address === 'string') return c.json({ message: address }, 400);
    store.save({ ...address, isApproved: entry.isApproved === true });
    return c.json(store.all());
  });

  app.delete('/api/admin/addresses/:id', (c) => {
    store.remove(c.req.param('id'));
    return c.json(store.all());
  });

  /** For "Karte teilen" and link previews. */
  app.get('/karte.png', (c) =>
    c.body(getShareImage(store.approved()).png(), 200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-cache' }),
  );

  app.onError((error, c) => {
    if (error instanceof HTTPException) return error.getResponse(); // Requests that are too large.
    console.error(`${c.req.method} ${c.req.path}:`, error);
    return c.json({ message: 'Da ist etwas schiefgelaufen. Versuch es gleich noch einmal.' }, 500);
  });

  return app;
}
