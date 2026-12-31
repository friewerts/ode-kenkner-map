// Access to the list of addresses in the repository. Every change is a commit on
// main, which GitHub Actions then publishes.

import type { Address } from '../../data';

const OWNER = 'friewerts';
const REPO = 'ode-kenkner-map';
const BRANCH = 'main';
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;
const FILE = `${API}/contents/src/data/addresses.json`;

export const ACTIONS_URL = `https://github.com/${OWNER}/${REPO}/actions`;

/** GitHub's form for a new token. Only the repository cannot be filled in by a link. */
export const NEW_TOKEN_URL = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({
  name: 'Kenkner-Karte',
  description: 'Adressen verwalten auf kenknen.oldsum.de/#verwalten',
  target_name: OWNER,
  expires_in: '90',
  contents: 'write',
})}`;

export class GitHubError extends Error {
  /** HTTP status, 0 without a connection. */
  status: number;

  constructor(status: number) {
    super(`GitHub: ${status}`);
    this.status = status;
  }
}

async function request(token: string, url: string, method = 'GET', body?: object) {
  const response = await fetch(url, {
    method,
    body: body && JSON.stringify(body),
    cache: 'no-store', // Otherwise the browser may answer with an old list for a minute.
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
  }).catch(() => {
    throw new GitHubError(0);
  });
  if (!response.ok) throw new GitHubError(response.status);
  return response.json();
}

/** Fails if the token may not write. The created object belongs to no commit, so nothing changes. */
export async function checkToken(token: string) {
  await request(token, `${API}/git/blobs`, 'POST', { content: 'Test' });
}

export async function loadAddresses(token: string): Promise<{ addresses: Address[]; sha: string }> {
  const { content, sha } = await request(token, `${FILE}?ref=${BRANCH}`);
  const bytes = Uint8Array.from(atob(content), (char) => char.charCodeAt(0));
  return { addresses: JSON.parse(new TextDecoder().decode(bytes)), sha };
}

/** `sha` is the version that gets replaced. GitHub refuses if it is not the latest. */
export async function saveAddresses(token: string, addresses: Address[], sha: string, message: string) {
  const bytes = new TextEncoder().encode(JSON.stringify(addresses, null, 2));
  const content = btoa(String.fromCharCode(...bytes));
  await request(token, FILE, 'PUT', { branch: BRANCH, message, content, sha });
}

/** Whether the published site already contains exactly this list. */
export async function isLive(addresses: Address[]) {
  const response = await fetch(`/addresses.json?${Date.now()}`, { cache: 'no-store' });
  return response.ok && (await response.text()) === JSON.stringify(addresses);
}
