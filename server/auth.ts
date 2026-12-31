import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import type { Context, MiddlewareHandler } from 'hono';
import { deleteCookie, getSignedCookie, setSignedCookie } from 'hono/cookie';
import type { Store } from './store.ts';

const COOKIE = 'session';
const COOKIE_PATH = '/api';
const MAX_AGE = 90 * 24 * 60 * 60;

// Without characters that look alike.
const CHARACTERS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Like "Kx7q-mP3z-Ra8w-Tn2c". */
export function generatePassword() {
  const part = () => Array.from({ length: 4 }, () => CHARACTERS[randomInt(CHARACTERS.length)]).join('');
  return [part(), part(), part(), part()].join('-');
}

/** A fast hash is enough, because passwords are always generated and too long to be guessed. */
export const hashPassword = (password: string) => createHash('sha256').update(password).digest('hex');

/** The cookie is signed with the hash, so a new password ends all sessions. */
export async function signIn(c: Context, store: Store, password: string) {
  const hash = store.getPasswordHash();
  if (!hash || !timingSafeEqual(Buffer.from(hash), Buffer.from(hashPassword(password)))) return false;

  await setSignedCookie(c, COOKIE, `${Date.now() + MAX_AGE * 1000}`, hash, {
    path: COOKIE_PATH,
    maxAge: MAX_AGE,
    httpOnly: true,
    sameSite: 'Strict',
    secure: process.env.NODE_ENV === 'production',
  });
  return true;
}

export const signOut = (c: Context) => deleteCookie(c, COOKIE, { path: COOKIE_PATH });

export function requireSession(store: Store): MiddlewareHandler {
  return async (c, next) => {
    const hash = store.getPasswordHash();
    const expires = hash && (await getSignedCookie(c, hash, COOKIE));
    if (!expires || Number(expires) < Date.now()) return c.json({ message: 'Bitte melde dich an.' }, 401);
    await next();
  };
}
