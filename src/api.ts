import type { Address, Entry } from '../shared/map';

export class ApiError extends Error {
  /** HTTP status, 0 without a connection. */
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request(method: string, path: string, body?: object) {
  const response = await fetch(`/api/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  }).catch(() => {
    throw new ApiError(0, 'Keine Verbindung. Versuch es gleich noch einmal.');
  });
  if (response.ok) return response;

  const { message } = await response.json().catch(() => ({}));
  throw new ApiError(response.status, message ?? `Der Server meldet einen Fehler (${response.status}).`);
}

const readEntries = async (response: Promise<Response>): Promise<Entry[]> => (await response).json();

/** Everything on the map, and those of the given entries that are still waiting for approval. */
export const loadEntries = (own: string[]) =>
  readEntries(request('GET', own.length ? `addresses?own=${own}` : 'addresses'));

export const submitAddress = (address: Address) => request('POST', 'addresses', address);

export const signIn = (password: string) => request('POST', 'session', { password });

export const signOut = () => request('DELETE', 'session');

// Only for the administration. All of them return the complete new list.

export const loadAllEntries = () => readEntries(request('GET', 'admin/addresses'));

/** Changes the given values, or adds an address. */
export const saveEntry = (id: string, values: Partial<Entry>) =>
  readEntries(request('PATCH', `admin/addresses/${id}`, values));

export const removeEntry = (id: string) => readEntries(request('DELETE', `admin/addresses/${id}`));
