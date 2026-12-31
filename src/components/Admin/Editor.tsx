import { useEffect, useState } from 'react';
import { Marker, useMapEvents } from 'react-leaflet';
import type { LatLng, Map } from 'leaflet';
import { toPosition } from '../../../shared/map';
import type { Entry } from '../../../shared/map';
import { removeEntry, saveEntry } from '../../api';
import { PENDING_OPACITY, icon, selectedIcon } from '../Map/icon';
import VillageMap, { HOUSE_ZOOM } from '../Map/VillageMap';
import AddressRow from './AddressRow';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const TapHandler: React.FC<{ onTap: (latlng: LatLng) => void }> = ({ onTap }) => {
  useMapEvents({ click: ({ latlng }) => onTap(latlng) });
  return null;
};

interface EditorProps {
  entries: Entry[];
  error: string;
  onRequest: (request: () => Promise<Entry[]>) => void;
  onSignOut: () => void;
}

const Editor: React.FC<EditorProps> = ({ entries, error, onRequest, onSignOut }) => {
  const [map, setMap] = useState<Map | null>(null);
  const [selectedId, setSelectedId] = useState<string>();
  /** Tapped on the map. Gets saved as soon as it has a name, or disappears again. */
  const [added, setAdded] = useState<Entry>();
  const [removed, setRemoved] = useState<Entry>();

  const pending = entries.filter(({ isApproved }) => !isApproved);
  const approved = entries
    .filter(({ isApproved }) => isApproved)
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const isUnnamed = added?.id === selectedId && !entries.some(({ id }) => id === selectedId);
  const all = added && isUnnamed ? [added, ...entries] : entries;

  // Goes through the waiting ones, unless something else was selected.
  const selected = all.find(({ id }) => id === selectedId) ?? pending[0];

  const { id: shownId, lat, lng, isApproved } = selected ?? {};

  useEffect(() => {
    if (!map || !shownId || !lat || !lng) return;
    // Comes closer to check whether it is the right house.
    if (!isApproved && map.getZoom() < HOUSE_ZOOM) map.setView([lat, lng], HOUSE_ZOOM);
    else map.panInside([lat, lng], { paddingTopLeft: [28, 84], paddingBottomRight: [28, 28] });
  }, [map, shownId, lat, lng, isApproved]);

  const change = (entry: Entry, values: Partial<Entry>) => {
    onRequest(() => saveEntry(entry.id, entry === added ? { ...added, ...values } : values));
    setRemoved(undefined);
    if (values.isApproved) setSelectedId(undefined); // On to the next one.
  };

  const remove = (entry: Entry) =>
    onRequest(async () => {
      const list = await removeEntry(entry.id);
      setRemoved(entry);
      return list;
    });

  const add = (latlng: LatLng) => {
    const id = crypto.randomUUID();
    setAdded({ id, name: '', ...toPosition(latlng), isApproved: true });
    setSelectedId(id);
  };

  const renderRow = (entry: Entry) => (
    <AddressRow
      key={entry.id}
      entry={entry}
      isSelected={entry === selected}
      onSelect={() => setSelectedId(entry.id)}
      onChange={(values) => change(entry, values)}
      onRemove={() => remove(entry)}
    />
  );

  return (
    <main className="admin">
      <div className="map">
        {/* A double tap would add an address with each of its taps. */}
        <VillageMap ref={setMap} addresses={entries} bottomPadding={28} doubleClickZoom={false}>
          <TapHandler onTap={add} />
          {all.map((entry) => {
            const isSelected = entry === selected;
            return (
              <Marker
                key={`${entry.id} ${entry.name}`} // Leaflet does not update the alternative text.
                position={[entry.lat, entry.lng]}
                icon={isSelected ? selectedIcon : icon}
                opacity={entry.isApproved || isSelected ? 1 : PENDING_OPACITY}
                zIndexOffset={isSelected ? 1000 : 0}
                draggable={isSelected}
                alt={entry.name}
                eventHandlers={{
                  click: () => setSelectedId(entry.id),
                  dragend: ({ target }) => {
                    const position = toPosition(target.getLatLng());
                    if (entry === added) setAdded({ ...added, ...position });
                    else change(entry, position);
                  },
                }}
              />
            );
          })}
        </VillageMap>
      </div>

      <div className="panel">
        <header>
          <h1>{count(approved.length, 'Haus', 'Häuser')}</h1>
          <a href="/">Zur Karte</a>
          <button type="button" onClick={onSignOut}>
            Abmelden
          </button>
        </header>
        <div className="list">
          {added && isUnnamed && <ul>{renderRow(added)}</ul>}
          {pending.length > 0 && (
            <>
              <h2>{count(pending.length, 'Haus wartet', 'Häuser warten')} auf Freigabe</h2>
              <ul>{pending.map(renderRow)}</ul>
              <h2>Auf der Karte</h2>
            </>
          )}
          <ul>{approved.map(renderRow)}</ul>
        </div>
        <footer>
          {error ? (
            <p role="alert" className="error">
              {error}
            </p>
          ) : removed ? (
            <>
              <p role="status">„{removed.name}“ gelöscht.</p>
              <button type="button" onClick={() => change(removed, removed)}>
                Rückgängig
              </button>
            </>
          ) : (
            <p className="hint">Tippe auf ein Haus, um es einzutragen. Den großen Marker kannst du verschieben.</p>
          )}
        </footer>
      </div>
    </main>
  );
};

export default Editor;
