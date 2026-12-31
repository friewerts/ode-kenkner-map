import { useEffect } from 'react';
import { AttributionControl, MapContainer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import markerIcon from '../../assets/marker.svg';
import { addresses, mapData, visiblePoints } from '../../data';
import Basemap from './Basemap';
import ShareButton from './ShareButton';
import UserLocation from './UserLocation';

const musicNoteIcon = L.icon({
  iconUrl: markerIcon,
  iconSize: [28, 28],
  popupAnchor: [0, -14],
});

// Draws beyond the visible area, so there are no gaps while dragging the map.
const renderer = L.svg({ padding: 0.5 });

const village = L.latLngBounds(visiblePoints);

// Room for the logo at the top and the share button at the bottom.
const FIT_OPTIONS: L.FitBoundsOptions = {
  paddingTopLeft: [28, 84],
  paddingBottomRight: [28, 84],
};

/** Stops zooming out where the map data ends. */
const ZoomLimit: React.FC = () => {
  const map = useMap();

  useEffect(() => {
    const update = () => {
      map.setMinZoom(0);
      map.setMinZoom(map.getBoundsZoom(mapData.bounds, true));
    };
    update();
    map.on('resize', update);
    return () => {
      map.off('resize', update);
    };
  }, [map]);

  return null;
};

const MapComponent: React.FC = () => (
  <main className="map">
    <MapContainer
      bounds={village}
      boundsOptions={FIT_OPTIONS}
      maxBounds={mapData.bounds}
      maxBoundsViscosity={1}
      maxZoom={18}
      zoomSnap={0}
      zoomControl={false}
      attributionControl={false}
      renderer={renderer}
    >
      <Basemap />
      <ZoomLimit />
      {addresses.map(({ id, name, lat, lng }) => (
        <Marker key={id} position={[lat, lng]} icon={musicNoteIcon} alt={name}>
          <Popup autoPanPaddingTopLeft={[16, 76]}>{name}</Popup>
        </Marker>
      ))}
      <UserLocation village={village} />
      <AttributionControl position="bottomleft" prefix={false} />
    </MapContainer>
    <ShareButton />
  </main>
);

export default MapComponent;
