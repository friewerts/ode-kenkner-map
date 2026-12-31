import { useEffect, useState } from 'react';
import { Marker, useMapEvents } from 'react-leaflet';
import type { LatLng, Map } from 'leaflet';
import type { Address } from '../../data';
import { houseIcon } from '../Map/icon';
import VillageMap from '../Map/VillageMap';
import AddressRow from './AddressRow';
import { applyChanges, commitMessage, compare } from './changes';
import { errorMessage } from './errors';
import { ACTIONS_URL, GitHubError, loadAddresses, saveAddresses } from './github';
import { useDeployment } from './useDeployment';

const DRAFT_KEY = 'kenkner-draft';

const icon = houseIcon(28);
const selectedIcon = houseIcon(42);

interface Versions {
  /** The list on GitHub. */
  saved: Address[];
  /** The same list with the changes that are not published yet. */
  draft: Address[];
}

const readStoredVersions = (): Versions | null => JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null');

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const position = ({ lat, lng }: LatLng) => ({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) });

const TapHandler: React.FC<{ onTap: (latlng: LatLng) => void }> = ({ onTap }) => {
  useMapEvents({ click: ({ latlng }) => onTap(latlng) });
  return null;
};

interface EditorProps {
  token: string;
  onLogOut: (reason?: string) => void;
}

const Editor: React.FC<EditorProps> = ({ token, onLogOut }) => {
  const [versions, setVersions] = useState<Versions | null>(null);
  const [selectedId, setSelectedId] = useState<string>();
  const [map, setMap] = useState<Map | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const saved = versions?.saved ?? [];
  const draft = versions?.draft ?? [];
  const changes = compare(saved, draft);
  const changeCount = changes.added.length + changes.changed.length + changes.removed.length;
  const deployment = useDeployment(versions?.saved);

  const handleError = (error: unknown) => {
    const message = errorMessage(error);
    if (error instanceof GitHubError && error.status === 401) onLogOut(message);
    else setError(message);
  };

  useEffect(() => {
    loadAddresses(token)
      .then(({ addresses }) => {
        const stored = readStoredVersions();
        setVersions({
          saved: addresses,
          draft: stored ? applyChanges(compare(stored.saved, stored.draft), addresses) : addresses,
        });
      })
      .catch(handleError);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only once per token
  }, [token]);

  // Phones discard pages in the background, for example while someone looks up a name in a chat.
  useEffect(() => {
    if (!versions) return;
    if (changeCount) localStorage.setItem(DRAFT_KEY, JSON.stringify(versions));
    else localStorage.removeItem(DRAFT_KEY);
  }, [versions, changeCount]);

  const edit = (update: (draft: Address[]) => Address[]) => {
    if (isSaving) return;
    setVersions((versions) => versions && { ...versions, draft: update(versions.draft) });
  };

  const change = (id: string, values: Partial<Address>) =>
    edit((draft) => draft.map((address) => (address.id === id ? { ...address, ...values } : address)));

  const select = (id: string) => {
    setSelectedId(id);
    // Drops the result of accidental taps: new addresses that never got a name.
    edit((draft) =>
      draft.filter((address) => address.id === id || address.name.trim() || saved.some((old) => old.id === address.id)),
    );
  };

  const add = (latlng: LatLng) => {
    const id = crypto.randomUUID();
    edit((draft) => [...draft, { id, name: '', ...position(latlng) }]);
    select(id);
  };

  const publish = async () => {
    setIsSaving(true);
    setError('');
    try {
      const latest = await loadAddresses(token);
      const changes = compare(
        saved,
        draft.map((address) => ({ ...address, name: address.name.trim() })),
      );
      const next = applyChanges(changes, latest.addresses);
      await saveAddresses(token, next, latest.sha, commitMessage(changes));
      setVersions({ saved: next, draft: next });
      setSelectedId(undefined);
    } catch (error) {
      handleError(error);
    } finally {
      setIsSaving(false);
    }
  };

  const discard = () => {
    if (window.confirm('Alle Änderungen verwerfen, die noch nicht veröffentlicht sind?')) {
      setVersions({ saved, draft: saved });
      setError('');
    }
  };

  const status = () => {
    if (error) return error;
    if (!versions) return 'Wird geladen …';
    if (isSaving) return 'Wird gespeichert …';
    if (changeCount) return count(changeCount, 'Änderung', 'Änderungen');
    if (deployment === 'pending') return 'Gespeichert. In etwa einer Minute ist es auf der Karte …';
    if (deployment === 'late') {
      return (
        <>
          Gespeichert, aber noch nicht auf der Karte. <a href={ACTIONS_URL}>Auf GitHub nachsehen</a>
        </>
      );
    }
    return deployment === 'live' && 'Alles ist live.';
  };

  // Sorted by the saved name, so that rows stay in place while typing.
  const rows = [
    ...[...changes.added].reverse(),
    ...[...saved]
      .sort((a, b) => a.name.localeCompare(b.name, 'de'))
      .map((old) => draft.find(({ id }) => id === old.id) ?? old),
  ];

  const rowState = (address: Address) => {
    if (changes.added.includes(address)) return 'neu';
    if (changes.changed.includes(address)) return 'geändert';
    if (changes.removed.includes(address)) return 'gelöscht';
  };

  return (
    <main className="admin">
      <div className="map">
        {/* A double tap would add an address with each of its taps. */}
        <VillageMap ref={setMap} bottomPadding={28} doubleClickZoom={false}>
          {versions && <TapHandler onTap={add} />}
          {draft.map(({ id, name, lat, lng }) => {
            const isSelected = id === selectedId;
            return (
              <Marker
                key={id}
                position={[lat, lng]}
                icon={isSelected ? selectedIcon : icon}
                zIndexOffset={isSelected ? 1000 : 0}
                draggable={isSelected && !isSaving}
                alt={name}
                eventHandlers={{
                  click: () => select(id),
                  dragend: ({ target }) => change(id, position(target.getLatLng())),
                }}
              />
            );
          })}
        </VillageMap>
      </div>

      <form
        className="panel"
        onSubmit={(event) => {
          event.preventDefault();
          publish();
        }}
      >
        <header>
          <h1>{count(draft.length, 'Adresse', 'Adressen')}</h1>
          <a href="/">Zur Karte</a>
          <button type="button" onClick={() => onLogOut()}>
            Abmelden
          </button>
        </header>
        <fieldset disabled={isSaving}>
          <p className="hint">
            {draft.some(({ id }) => id === selectedId)
              ? 'Der große Marker lässt sich auf der Karte verschieben.'
              : 'Zoome auf der Karte heran und tippe auf ein Haus, um es hinzuzufügen.'}
          </p>
          <ul>
            {rows.map((address) => (
              <AddressRow
                key={address.id}
                name={address.name}
                state={rowState(address)}
                isSelected={address.id === selectedId}
                onSelect={() => {
                  select(address.id);
                  map?.panInside([address.lat, address.lng], { paddingTopLeft: [28, 84], paddingBottomRight: [28, 28] });
                }}
                onRename={(name) => change(address.id, { name })}
                onRemove={() => edit((draft) => draft.filter(({ id }) => id !== address.id))}
                onRestore={() => edit((draft) => [...draft, address])}
              />
            ))}
          </ul>
        </fieldset>
        <footer>
          <p role="status" className={error ? 'error' : undefined}>
            {status()}
          </p>
          {changeCount > 0 && (
            <>
              <button type="button" onClick={discard} disabled={isSaving}>
                Verwerfen
              </button>
              <button type="submit" className="button-primary" disabled={isSaving}>
                Veröffentlichen
              </button>
            </>
          )}
        </footer>
      </form>
    </main>
  );
};

export default Editor;
