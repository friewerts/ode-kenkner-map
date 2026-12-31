import L from 'leaflet';
import markerIcon from '../../../shared/marker.svg';

const houseIcon = (size: number) =>
  L.icon({ iconUrl: markerIcon, iconSize: [size, size], popupAnchor: [0, -size / 2] });

export const icon = houseIcon(28);
export const selectedIcon = houseIcon(42);

/** For houses that are waiting for approval. */
export const PENDING_OPACITY = 0.6;
