import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { after, beforeEach, describe, test } from 'node:test';
import type { Address, Entry } from '../shared/map.ts';
import { createApi } from './api.ts';
import { generatePassword, hashPassword } from './auth.ts';
import { createNotifier } from './notify.ts';
import { createSite } from './site.ts';
import { openStore } from './store.ts';
import type { Store } from './store.ts';

const PASSWORD = generatePassword();

const directory = mkdtempSync(join(tmpdir(), 'kenkner-'));
mkdirSync(join(directory, 'assets'));
writeFileSync(join(directory, 'index.html'), '<meta content="https://kenknen.oldsum.de/karte.png" />');
writeFileSync(join(directory, 'sw.js'), '// service worker');
writeFileSync(join(directory, 'assets/index-abc.js'), '// code');
after(() => rmSync(directory, { recursive: true }));

const house: Address = { id: 'a1b2c3', name: 'Inge & Hark', lat: 54.7301, lng: 8.4512 };

let store: Store;
let submitted: number;
let site: ReturnType<typeof createSite>;

beforeEach(() => {
  store = openStore(':memory:');
  store.setPasswordHash(hashPassword(PASSWORD));
  submitted = 0;
  site = createSite(createApi(store, { onSubmit: () => submitted++, proxies: 2 }), store, directory);
});

const send = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
  site.request(path, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.7, 10.0.0.1', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

const signIn = async () => {
  const response = await send('POST', '/api/session', { password: PASSWORD });
  assert.equal(response.status, 204);
  return { Cookie: response.headers.get('Set-Cookie')!.split(';')[0] };
};

const publicList = async (own = ''): Promise<Entry[]> => (await send('GET', `/api/addresses${own}`)).json();

describe('entering a house', () => {
  test('starts with the addresses of the static version', async () => {
    const list = await publicList();
    assert.equal(list.length, 22);
    assert.ok(list.every(({ isApproved }) => isApproved));
  });

  test('only shows it to others after the approval', async () => {
    assert.equal((await send('POST', '/api/addresses', house)).status, 201);
    assert.equal(submitted, 1);
    assert.equal((await publicList()).length, 22);
    assert.deepEqual((await publicList(`?own=${house.id},unknown`)).at(-1), { ...house, isApproved: false });

    const session = await signIn();
    const [first] = await (await send('GET', '/api/admin/addresses', undefined, session)).json();
    assert.deepEqual(first, { ...house, isApproved: false });
    await send('PATCH', `/api/admin/addresses/${house.id}`, { isApproved: true }, session);

    const list = await publicList(`?own=${house.id}`);
    assert.deepEqual(list.filter(({ id }) => id === house.id), [{ ...house, isApproved: true }]);
  });

  test('can be sent again, but not change an approved one', async () => {
    await send('POST', '/api/addresses', house);
    await send('POST', '/api/addresses', { ...house, name: ' Inge,\n Hark ' });
    assert.equal(store.countPending(), 1);
    assert.equal(store.find(house.id)?.name, 'Inge, Hark');

    store.save({ ...house, isApproved: true });
    await send('POST', '/api/addresses', { ...house, name: 'Jemand anders' });
    assert.deepEqual(store.find(house.id), { ...house, isApproved: true });
  });

  test('refuses nonsense', async () => {
    const wrong = [
      null,
      [],
      { ...house, name: ' ' },
      { ...house, name: 'x'.repeat(61) },
      { ...house, name: { toString: 'x' } },
      { ...house, lat: '54.73' },
      { ...house, lat: house.lng, lng: house.lat },
      { ...house, lat: NaN },
      { ...house, id: '../x' },
      { ...house, id: undefined },
    ];
    for (const body of wrong) {
      const response = await send('POST', '/api/addresses', body);
      assert.equal(response.status, 400, JSON.stringify(body));
      assert.ok((await response.json()).message);
    }
    assert.equal((await send('POST', '/api/addresses', { ...house, extra: 'x'.repeat(20_000) })).status, 413);
    assert.equal(store.countPending(), 0);
  });

  test('is limited per visitor', async () => {
    const from = (forwarded: string, id: string) =>
      send('POST', '/api/addresses', { ...house, id }, { 'X-Forwarded-For': forwarded });

    for (let i = 0; i < 50; i++) assert.equal((await from('203.0.113.1, 10.0.0.1', `a${i}`)).status, 201);
    assert.equal((await from('203.0.113.1, 10.0.0.1', 'b')).status, 429);
    // Made up by the visitor, the proxies append the real address.
    assert.equal((await from('192.0.2.1, 203.0.113.1, 10.0.0.1', 'b')).status, 429);
    assert.equal((await from('203.0.113.2, 10.0.0.1', 'b')).status, 201);
  });

  test('is limited in total', async () => {
    for (let i = 0; i < 200; i++) store.submit({ ...house, id: `p${i}` });
    assert.equal((await send('POST', '/api/addresses', house)).status, 429);
  });
});

describe('administration', () => {
  test('needs the password', async () => {
    const attempts = [undefined, { Cookie: 'session=1' }, { Cookie: `session=${Date.now() + 1e9}.abc` }];
    for (const headers of attempts) {
      assert.equal((await send('GET', '/api/admin/addresses', undefined, headers)).status, 401);
      assert.equal((await send('PATCH', `/api/admin/addresses/${house.id}`, house, headers)).status, 401);
      assert.equal((await send('DELETE', '/api/admin/addresses/1', undefined, headers)).status, 401);
    }
    for (const password of ['', 'falsch', null, { length: 1 }, hashPassword(PASSWORD)]) {
      const response = await send('POST', '/api/session', { password });
      assert.equal(response.status, 401);
      assert.equal(response.headers.get('Set-Cookie'), null);
    }
    assert.equal((await publicList()).length, 22);
  });

  test('ends all sessions with a new password', async () => {
    const session = await signIn();
    assert.equal((await send('GET', '/api/admin/addresses', undefined, session)).status, 200);
    store.setPasswordHash(hashPassword(generatePassword()));
    assert.equal((await send('GET', '/api/admin/addresses', undefined, session)).status, 401);
  });

  test('is closed as long as there is no password', async () => {
    store = openStore(':memory:');
    site = createSite(createApi(store), store, directory);
    assert.equal((await send('POST', '/api/session', { password: '' })).status, 401);
    assert.equal((await send('GET', '/api/admin/addresses')).status, 401);
  });

  test('ends sessions after 90 days', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
    const session = await signIn();
    t.mock.timers.tick(89 * 24 * 60 * 60 * 1000);
    assert.equal((await send('GET', '/api/admin/addresses', undefined, session)).status, 200);
    t.mock.timers.tick(2 * 24 * 60 * 60 * 1000);
    assert.equal((await send('GET', '/api/admin/addresses', undefined, session)).status, 401);
  });

  test('keeps the cookie away from scripts and other sites', async () => {
    const response = await send('POST', '/api/session', { password: PASSWORD });
    const cookie = response.headers.get('Set-Cookie')!;
    for (const part of ['HttpOnly', 'SameSite=Strict', 'Path=/api']) assert.ok(cookie.includes(part), cookie);
    // No permission for requests of other websites.
    const preflight = await send('OPTIONS', '/api/admin/addresses/1', undefined, { Origin: 'https://example.org' });
    assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), null);
  });

  test('adds, changes and removes', async () => {
    const session = await signIn();
    const change = async (method: string, id: string, body?: unknown): Promise<Entry[]> =>
      (await send(method, `/api/admin/addresses/${id}`, body, session)).json();

    assert.equal((await change('PATCH', house.id, { ...house, isApproved: true })).length, 23);
    const renamed = await change('PATCH', house.id, { name: 'Hark' });
    assert.deepEqual(renamed.find(({ id }) => id === house.id), { ...house, name: 'Hark', isApproved: true });
    assert.equal((await change('DELETE', house.id)).length, 22);
    assert.equal((await change('DELETE', house.id)).length, 22);
    for (const wrong of [{ name: 'Nur ein Name' }, { ...house, lat: 0 }]) {
      assert.ok('message' in (await change('PATCH', house.id, wrong)));
    }
    assert.equal((await publicList()).length, 22);
  });
});

describe('website', () => {
  test('links the current share image', async () => {
    const versionOf = async (path: string) => (await (await send('GET', path)).text()).match(/karte\.png\?v=(\w{8})"/)?.[1];
    const before = await versionOf('/');
    assert.ok(before);
    assert.equal(await versionOf('/verwalten'), before);
    store.submit(house);
    assert.equal(await versionOf('/'), before);
    store.save({ ...house, isApproved: true });
    assert.notEqual(await versionOf('/'), before);
  });

  test('draws the share image', async () => {
    const image = async () => Buffer.from(await (await send('GET', '/karte.png?v=1')).arrayBuffer());
    const before = await image();
    assert.equal(before.subarray(1, 4).toString(), 'PNG');
    assert.deepEqual([before.readUInt32BE(16), before.readUInt32BE(20)], [1200, 630]);
    store.save({ ...house, isApproved: true });
    assert.ok(!before.equals(await image()));
  });

  test('only lets browsers keep files that never change', async () => {
    const cacheControl = async (path: string) => (await send('GET', path)).headers.get('Cache-Control');
    assert.match((await cacheControl('/assets/index-abc.js'))!, /immutable/);
    for (const path of ['/', '/index.html', '/sw.js', '/karte.png']) assert.equal(await cacheControl(path), 'no-cache');
    for (const path of ['/api/addresses', '/api/admin/addresses']) assert.equal(await cacheControl(path), 'no-store');
  });

  test('answers unchanged files without content', async () => {
    const tag = (await send('GET', '/sw.js')).headers.get('ETag')!;
    assert.equal((await send('GET', '/sw.js', undefined, { 'If-None-Match': tag })).status, 304);
  });

  test('has no other files', async () => {
    for (const path of ['/unbekannt', '/../package.json', '/%2e%2e/package.json', '/api/unbekannt', '/data/kenkner.db']) {
      assert.equal((await send('GET', path)).status, 404, path);
    }
  });
});

test('keeps everything after a restart', () => {
  const file = join(directory, 'data/kenkner.db');
  let store = openStore(file);
  store.save({ ...house, isApproved: true });
  store.remove('1');
  store.close();
  store = openStore(file);
  assert.equal(store.approved().length, 22);
  assert.equal(store.find('1'), undefined);
  store.close();
});

test('announces waiting entries together and without names', async () => {
  const messages: { title: unknown; click: unknown; text: string }[] = [];
  const ntfy = createServer(async (request, response) => {
    const { title, click } = request.headers;
    messages.push({ title, click, text: Buffer.concat(await request.toArray()).toString() });
    response.end();
  }).listen(0);
  const notify = createNotifier(`http://127.0.0.1:${(ntfy.address() as AddressInfo).port}/topic`, store.countPending, 20);

  store.submit(house);
  notify();
  store.submit({ ...house, id: 'second' });
  notify();
  await sleep(200);
  const click = 'https://kenknen.oldsum.de/verwalten';
  assert.deepEqual(messages, [{ title: 'Kenkner-Karte', click, text: '2 Häuser warten auf Freigabe.' }]);

  store.remove('second');
  notify();
  await sleep(200);
  assert.equal(messages[1].text, 'Ein Haus wartet auf Freigabe.');

  notify();
  store.remove(house.id);
  await sleep(200);
  assert.equal(messages.length, 2);
  ntfy.close();
});
