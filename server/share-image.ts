// Draws the share image (link preview and "Karte teilen") from the same data and
// styles as the map, so it always shows the current addresses.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import { mapData, visiblePoints } from '../shared/map.ts';
import type { Address } from '../shared/map.ts';
import { BUILDING_OPACITY, ROADS, ROAD_OPACITY, WHITE, roadStroke } from '../shared/style.ts';

// Size recommended for link previews, also part of index.html.
const WIDTH = 1200;
const HEIGHT = 630;
const MARGIN = { x: 110, y: 75 };
const GREEN = '#49654C';
const MARKER_SIZE = 32;
const MARKER_URL = '{marker}';

const require = createRequire(import.meta.url);
const font = readFileSync(require.resolve('@fontsource/montserrat/files/montserrat-latin-600-normal.woff2'));

await initWasm(readFileSync(require.resolve('@resvg/resvg-wasm/index_bg.wasm'))).catch((error) => {
  // The dev server loads this module again when it restarts. Any other problem only affects the image.
  if (!`${error}`.includes('Already initialized')) console.error('No share image:', error);
});

/** Web Mercator position as a fraction of the world map. */
function project([lat, lng]: [number, number]) {
  return {
    x: lng / 360 + 0.5,
    y: 0.5 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / (2 * Math.PI),
  };
}

function drawSvg(addresses: Address[]) {
  const visible = visiblePoints(addresses).map(project);
  const xs = visible.map(({ x }) => x);
  const ys = visible.map(({ y }) => y);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];

  const scale = Math.min(
    (WIDTH - 2 * MARGIN.x) / (right - left),
    (HEIGHT - 2 * MARGIN.y) / (bottom - top),
  );
  const zoom = Math.log2(scale / 256);

  const toPixels = ({ x, y }: { x: number; y: number }) => [
    ((x - (left + right) / 2) * scale + WIDTH / 2).toFixed(1),
    ((y - (top + bottom) / 2) * scale + HEIGHT / 2).toFixed(1),
  ];
  const path = (lines: [number, number][][]) =>
    lines.map((line) => `M${line.map((point) => toPixels(project(point)).join(' ')).join('L')}`).join('');

  const roads = ROADS.map((road) => {
    const { width, dashes = 'none' } = roadStroke(road, zoom);
    return `<path d="${path(mapData.roads[road.kind])}" stroke-width="${width}" stroke-dasharray="${dashes}"/>`;
  });
  const markers = addresses.map(({ lat, lng }) => {
    const [x, y] = toPixels(project([lat, lng]));
    return `<use href="#marker" x="${x}" y="${y}"/>`;
  });

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
      <defs>
        <image id="marker" x="${-MARKER_SIZE / 2}" y="${-MARKER_SIZE / 2}" width="${MARKER_SIZE}" height="${MARKER_SIZE}" href="${MARKER_URL}"/>
      </defs>
      <rect width="100%" height="100%" fill="${GREEN}"/>
      <g opacity="${ROAD_OPACITY}">
        <path d="${path(mapData.buildings)}" fill="${WHITE}" fill-opacity="${BUILDING_OPACITY}"/>
        <g fill="none" stroke="${WHITE}" stroke-linecap="round" stroke-linejoin="round">${roads.join('')}</g>
      </g>
      ${markers.join('')}
      <g font-family="Montserrat" font-weight="600" fill="${WHITE}" stroke="${GREEN}" stroke-linejoin="round" paint-order="stroke">
        <text x="24" y="${HEIGHT - 24}" font-size="28" stroke-width="12">kenknen.oldsum.de</text>
        <text x="${WIDTH - 24}" y="${HEIGHT - 24}" font-size="13" stroke-width="8" text-anchor="end">© OpenStreetMap-Mitwirkende</text>
      </g>
    </svg>`;
}

let marker: string | undefined;

/** Twice the size it is shown in, for sharp edges. */
function drawMarker() {
  const svg = readFileSync(new URL('../shared/marker.svg', import.meta.url));
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: 2 * MARKER_SIZE } }).render().asPng();
  return `data:image/png;base64,${Buffer.from(png).toString('base64')}`;
}

function drawPng(svg: string) {
  // As a vector graphic, the marker would be drawn again for each house, which takes most of the time.
  marker ??= drawMarker();
  const image = new Resvg(svg.replace(MARKER_URL, marker), { font: { fontBuffers: [font] } }).render();
  return new Uint8Array(image.asPng());
}

function createShareImage(addresses: Address[]) {
  const svg = drawSvg(addresses);
  let png: Uint8Array<ArrayBuffer> | undefined;

  return {
    addresses: JSON.stringify(addresses),
    /** Changes with the picture. */
    version: createHash('sha256').update(svg).digest('hex').slice(0, 8),
    png: () => (png ??= drawPng(svg)),
  };
}

let current: ReturnType<typeof createShareImage> | undefined;

/** Draws a new picture only after a change. */
export function getShareImage(addresses: Address[]) {
  if (current?.addresses !== JSON.stringify(addresses)) current = createShareImage(addresses);
  return current;
}
