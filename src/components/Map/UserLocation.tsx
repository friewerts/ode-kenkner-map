import { useEffect, useRef, useState } from 'react';
import { Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { mapData } from '../../data';

const PERMISSION_DENIED = 1;
const WALKING_ZOOM = 16;

const userIcon = L.divIcon({ className: 'user-location', iconSize: [12, 12] });

interface UserLocationProps {
  village: L.LatLngBounds;
}

/** Shows where the user is and moves the map there once, if they are in the village. */
const UserLocation: React.FC<UserLocationProps> = ({ village }) => {
  const [position, setPosition] = useState<L.LatLng | null>(null);
  const mayCenter = useRef(true);
  const keepView = () => {
    mayCenter.current = false;
  };

  const map = useMapEvents({
    locationfound({ latlng }) {
      setPosition(L.latLngBounds(mapData.bounds).contains(latlng) ? latlng : null);

      if (mayCenter.current && village.pad(0.25).contains(latlng)) {
        keepView();
        map.setView(latlng, Math.max(map.getZoom(), WALKING_ZOOM));
      }
    },
    locationerror({ code }) {
      // Keep the last position on timeouts, GPS usually recovers.
      if (code === PERMISSION_DENIED) setPosition(null);
    },
    // Do not move the map away from someone who is already using it.
    dragstart: keepView,
    zoomstart: keepView,
    popupopen: keepView,
  });

  useEffect(() => {
    map.locate({ watch: true, enableHighAccuracy: true });
    return () => {
      map.stopLocate();
    };
  }, [map]);

  return position && <Marker position={position} icon={userIcon} interactive={false} zIndexOffset={1000} />;
};

export default UserLocation;
