import L from 'leaflet';
import markerIcon from '../../assets/marker.svg';

export const houseIcon = (size: number) =>
  L.icon({ iconUrl: markerIcon, iconSize: [size, size], popupAnchor: [0, -size / 2] });
