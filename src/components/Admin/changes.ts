import type { Address } from '../../data';

export interface Changes {
  added: Address[];
  changed: Address[];
  removed: Address[];
}

const find = (list: Address[], id: string) => list.find((address) => address.id === id);

export function compare(before: Address[], after: Address[]): Changes {
  return {
    added: after.filter(({ id }) => !find(before, id)),
    changed: after.filter(({ id, name, lat, lng }) => {
      const old = find(before, id);
      return old && (old.name !== name || old.lat !== lat || old.lng !== lng);
    }),
    removed: before.filter(({ id }) => !find(after, id)),
  };
}

/** Transfers the changes between two versions to the latest list, which may have changed meanwhile. */
export function applyChanges({ added, changed, removed }: Changes, latest: Address[]) {
  return [
    ...latest
      .filter(({ id }) => !find(removed, id))
      .map((address) => find(changed, address.id) ?? address),
    ...added.filter(({ id }) => !find(latest, id)),
  ];
}

export function commitMessage({ added, changed, removed }: Changes) {
  const line = (label: string, list: Address[]) =>
    list.length ? [`${label}: ${list.map(({ name }) => name).join(', ')}`] : [];

  return [
    'Adressen aktualisiert',
    '',
    ...line('Neu', added),
    ...line('Geändert', changed),
    ...line('Entfernt', removed),
  ].join('\n');
}
