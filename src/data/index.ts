import rawAddresses from './addresses.json';
import rawMapData from './oldsum-map.json';

type Point = [lat: number, lng: number];

export interface Address {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export type RoadKind = 'path' | 'lane' | 'street' | 'main';

interface MapData {
  /** Area covered by the data: south-west and north-east corner. */
  bounds: [Point, Point];
  roads: Record<RoadKind, Point[][]>;
  buildings: Point[][];
}

export const addresses: Address[] = rawAddresses;

/** Roads and buildings from OpenStreetMap, created by `npm run update-map`. */
export const mapData = rawMapData as unknown as MapData;

const VILLAGE_CENTER: Point[] = [
  [54.7285, 8.4485],
  [54.7325, 8.4625],
];

/** Has to fit on the screen: all addresses, and the village even without any. */
export const visiblePoints: Point[] = [
  ...VILLAGE_CENTER,
  ...addresses.map(({ lat, lng }): Point => [lat, lng]),
];
