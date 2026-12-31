import { useState } from 'react';
import { Marker, Popup } from 'react-leaflet';
import type { LatLng } from 'leaflet';
import { toPosition } from '../../../shared/map';
import { useEntries } from '../../useEntries';
import AddHouse from './AddHouse';
import HousePicker from './HousePicker';
import { PENDING_OPACITY, icon } from './icon';
import ShareButton from './ShareButton';
import UserLocation from './UserLocation';
import VillageMap from './VillageMap';

/** A house that a visitor is about to enter. */
interface NewHouse {
  id: string;
  position?: LatLng;
}

const MapComponent: React.FC = () => {
  const { entries, isMissing, submit } = useEntries();
  const [newHouse, setNewHouse] = useState<NewHouse>();
  const [sentId, setSentId] = useState<string>();

  const add = async ({ id, position }: NewHouse, name: string) => {
    setSentId(id);
    await submit({ id, name, ...toPosition(position!) });
    setNewHouse(undefined);
  };

  return (
    <main className={newHouse ? 'map picking' : 'map'}>
      <VillageMap bottomPadding={84} addresses={entries}>
        {entries.map(({ id, name, lat, lng, isApproved }) => (
          <Marker
            key={`${id} ${name}`} // Leaflet does not update the alternative text.
            position={[lat, lng]}
            icon={icon}
            opacity={isApproved ? 1 : PENDING_OPACITY}
            alt={name}
            eventHandlers={{
              // Tells whoever just entered it that it is waiting.
              add: ({ target }) => {
                if (id === sentId) target.openPopup();
              },
            }}
          >
            <Popup autoPanPaddingTopLeft={[16, 76]}>
              {name}
              {!isApproved && <small>wartet auf Freigabe</small>}
            </Popup>
          </Marker>
        ))}
        <UserLocation />
        {newHouse && (
          <HousePicker
            position={newHouse.position}
            onPick={(position) => setNewHouse({ ...newHouse, position })}
          />
        )}
      </VillageMap>

      {newHouse ? (
        <AddHouse
          hasPosition={Boolean(newHouse.position)}
          onSubmit={(name) => add(newHouse, name)}
          onClose={() => setNewHouse(undefined)}
        />
      ) : (
        <>
          <button type="button" className="add-button" onClick={() => setNewHouse({ id: crypto.randomUUID() })}>
            Bei uns kann man kenknern
          </button>
          <ShareButton />
        </>
      )}

      {isMissing && (
        <p role="status" className="notice">
          Die Häuser lassen sich gerade nicht laden. Ich versuche es weiter …
        </p>
      )}
    </main>
  );
};

export default MapComponent;
