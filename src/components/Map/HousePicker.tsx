import { Marker, useMapEvents } from 'react-leaflet';
import type { LatLng } from 'leaflet';
import { selectedIcon } from './icon';
import { HOUSE_ZOOM } from './VillageMap';

/** Roughly, it covers the bottom of the map. */
const FORM_HEIGHT = 230;

interface HousePickerProps {
  position?: LatLng;
  onPick: (position: LatLng) => void;
}

/** Lets visitors tap their house, and comes closer so that they can check the spot. */
const HousePicker: React.FC<HousePickerProps> = ({ position, onPick }) => {
  const map = useMapEvents({
    click({ latlng }) {
      onPick(latlng);
      const zoom = Math.max(map.getZoom(), HOUSE_ZOOM);
      const center = map.project(latlng, zoom).add([0, FORM_HEIGHT / 2]);
      map.setView(map.unproject(center, zoom), zoom);
    },
  });

  return position && <Marker position={position} icon={selectedIcon} interactive={false} zIndexOffset={1000} />;
};

export default HousePicker;
