import rawMapData from './oldsum-map.json' with { type: 'json' };

type Point = [lat: number, lng: number];

export interface Address {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface Entry extends Address {
  /** Until then only the administration and the device it was entered on can see it. */
  isApproved: boolean;
}

export const MAX_NAME_LENGTH = 60;

export type RoadKind = 'path' | 'lane' | 'street' | 'main';

interface MapData {
  /** Area covered by the data: south-west and north-east corner. */
  bounds: [Point, Point];
  roads: Record<RoadKind, Point[][]>;
  buildings: Point[][];
}

/** Roads and buildings from OpenStreetMap, created by `npm run update-map`. */
export const mapData = rawMapData as unknown as MapData;

export const VILLAGE: Point[] = [
  [54.7277, 8.4473],
  [54.733, 8.4633],
];

/** Has to fit on the screen: the village and all addresses around it. */
export const visiblePoints = (addresses: Address[]): Point[] => [
  ...VILLAGE,
  ...addresses.map(({ lat, lng }): Point => [lat, lng]),
];

/** Six decimals are about 10 cm. */
export const toPosition = ({ lat, lng }: { lat: number; lng: number }) => ({
  lat: Number(lat.toFixed(6)),
  lng: Number(lng.toFixed(6)),
});
