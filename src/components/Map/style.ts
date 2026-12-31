// Look of the map, shared by the live map and the generated share image.

import type { RoadKind } from '../../data';

export const WHITE = '#fff';

/** Low enough for the white dot of the user's position to stand out. */
export const ROAD_OPACITY = 0.6;

/** Divided, because the buildings are drawn in one group with the roads. */
export const BUILDING_OPACITY = 0.13 / ROAD_OPACITY;

interface Road {
  kind: RoadKind;
  /** Width on the ground, so that roads grow with the zoom. */
  meters: number;
  /** Keeps roads visible when zoomed out. */
  minPixels: number;
  dotted?: boolean;
}

/** From bottom to top. */
export const ROADS: Road[] = [
  { kind: 'path', meters: 1.6, minPixels: 1.2, dotted: true },
  { kind: 'lane', meters: 2.6, minPixels: 1.2 },
  { kind: 'street', meters: 4, minPixels: 1.8 },
  { kind: 'main', meters: 6, minPixels: 2.6 },
];

const EARTH_CIRCUMFERENCE = 40_075_017;
const OLDSUM_LATITUDE = 54.73;

export function roadStroke({ meters, minPixels, dotted }: Road, zoom: number) {
  const metersPerPixel =
    (EARTH_CIRCUMFERENCE * Math.cos((OLDSUM_LATITUDE * Math.PI) / 180)) / (256 * 2 ** zoom);
  const width = Math.max(minPixels, meters / metersPerPixel);

  // Zero-length dashes with round caps become dots.
  return { width, dashes: dotted ? `0.01 ${width * 2.2}` : undefined };
}
