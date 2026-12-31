import { Marker, Popup } from 'react-leaflet';
import { addresses } from '../../data';
import { houseIcon } from './icon';
import ShareButton from './ShareButton';
import UserLocation from './UserLocation';
import VillageMap from './VillageMap';

const icon = houseIcon(28);

const MapComponent: React.FC = () => (
  <main className="map">
    <VillageMap bottomPadding={84}>
      {addresses.map(({ id, name, lat, lng }) => (
        <Marker key={id} position={[lat, lng]} icon={icon} alt={name}>
          <Popup autoPanPaddingTopLeft={[16, 76]}>{name}</Popup>
        </Marker>
      ))}
      <UserLocation />
    </VillageMap>
    <ShareButton />
  </main>
);

export default MapComponent;
