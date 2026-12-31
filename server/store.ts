import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Address, Entry } from '../shared/map.ts';

const DEFAULT_FILE = join(process.env.DATA_DIR ?? 'data', 'kenkner.db');

/** Each one runs once, so only ever append to this list. */
const MIGRATIONS = [
  `CREATE TABLE addresses (
     id TEXT PRIMARY KEY,
     name TEXT NOT NULL,
     lat REAL NOT NULL,
     lng REAL NOT NULL,
     approved INTEGER NOT NULL,
     created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
   ) STRICT;
   CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;`,
];

const COLUMNS = 'id, name, lat, lng, approved';

type Row = Address & { approved: number };

const toEntry = (row: unknown): Entry => {
  const { approved, ...address } = row as Row;
  return { ...address, isApproved: approved === 1 };
};

export type Store = ReturnType<typeof openStore>;

export function openStore(file = DEFAULT_FILE) {
  mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  // Lets the old and the new version run side by side for a moment during an update.
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');

  db.exec('BEGIN IMMEDIATE');
  const { user_version: version } = db.prepare('PRAGMA user_version').get() as { user_version: number };
  MIGRATIONS.slice(version).forEach((sql) => db.exec(sql));
  db.exec(`PRAGMA user_version = ${MIGRATIONS.length}`);

  const save = db.prepare(`
    INSERT INTO addresses (${COLUMNS}) VALUES (:id, :name, :lat, :lng, :approved)
    ON CONFLICT (id) DO UPDATE SET name = :name, lat = :lat, lng = :lng, approved = :approved`);
  const saveEntry = ({ isApproved, id, name, lat, lng }: Entry) => {
    save.run({ id, name, lat, lng, approved: Number(isApproved) });
  };

  if (version === 0) {
    const initial: Address[] = JSON.parse(readFileSync(new URL('./addresses.json', import.meta.url), 'utf8'));
    initial.forEach((address) => saveEntry({ ...address, isApproved: true }));
  }
  db.exec('COMMIT');

  const approved = db.prepare(`SELECT ${COLUMNS} FROM addresses WHERE approved = 1 ORDER BY name, id`);
  const all = db.prepare(`SELECT ${COLUMNS} FROM addresses ORDER BY approved, created_at, id`);
  const byId = db.prepare(`SELECT ${COLUMNS} FROM addresses WHERE id = ?`);
  const pending = db.prepare('SELECT count(*) AS count FROM addresses WHERE approved = 0');
  const remove = db.prepare('DELETE FROM addresses WHERE id = ?');
  // Sending it again corrects an entry, but only as long as it has not been approved.
  const submit = db.prepare(`
    INSERT INTO addresses (${COLUMNS}) VALUES (:id, :name, :lat, :lng, 0)
    ON CONFLICT (id) DO UPDATE SET name = :name, lat = :lat, lng = :lng WHERE approved = 0`);
  const readPassword = db.prepare("SELECT value FROM settings WHERE key = 'password'");
  const writePassword = db.prepare("INSERT OR REPLACE INTO settings VALUES ('password', ?)");

  return {
    approved: () => approved.all().map(toEntry),
    all: () => all.all().map(toEntry),
    find: (id: string) => {
      const row = byId.get(id);
      return row && toEntry(row);
    },
    countPending: () => pending.get()!.count as number,
    submit: ({ id, name, lat, lng }: Address) => {
      submit.run({ id, name, lat, lng });
    },
    save: saveEntry,
    remove: (id: string) => {
      remove.run(id);
    },
    getPasswordHash: () => readPassword.get()?.value as string | undefined,
    setPasswordHash: (hash: string) => {
      writePassword.run(hash);
    },
    close: () => db.close(),
  };
}
