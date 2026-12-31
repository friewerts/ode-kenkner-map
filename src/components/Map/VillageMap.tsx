import { useEffect } from 'react';
import type { ReactNode, Ref } from 'react';
import { AttributionControl, MapContainer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { mapData, visiblePoints } from '../../data';
import Basemap from './Basemap';

// Draws beyond the visible area, so there are no gaps while dragging the map.
const renderer = L.svg({ padding: 0.5 });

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

interface VillageMapProps {
  /** Room for controls at the bottom, the logo at the top is always considered. */
  bottomPadding: number;
  doubleClickZoom?: boolean;
  ref?: Ref<L.Map>;
  children: ReactNode;
}

/** Roads and buildings of Oldsum, showing the whole village at first. */
const VillageMap: React.FC<VillageMapProps> = ({ bottomPadding, children, ...options }) => (
  <MapContainer
    bounds={L.latLngBounds(visiblePoints)}
    boundsOptions={{ paddingTopLeft: [28, 84], paddingBottomRight: [28, bottomPadding] }}
    maxBounds={mapData.bounds}
    maxBoundsViscosity={1}
    maxZoom={18}
    zoomSnap={0}
    zoomControl={false}
    attributionControl={false}
    renderer={renderer}
    {...options}
  >
    <Basemap />
    <ZoomLimit />
    {children}
    <AttributionControl position="bottomleft" prefix={false} />
  </MapContainer>
);

export default VillageMap;
