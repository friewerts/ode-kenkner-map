// Vite plugin that draws the share image (link preview and "Karte teilen") from
// the same data as the app, so it is up to date after every change of addresses.

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import type { Plugin } from 'vite';
import { BUILDING_OPACITY, ROADS, ROAD_OPACITY, WHITE, roadStroke } from '../src/components/Map/style';
import { addresses, mapData, visiblePoints } from '../src/data';

const SITE = 'https://kenknen.oldsum.de';
const MODULE_ID = 'virtual:share-image';
const FILE_NAME = 'kenkner-karte.png';

// Size recommended for link previews.
const WIDTH = 1200;
const HEIGHT = 630;
const MARGIN = { x: 110, y: 75 };
const GREEN = '#49654C';
const MARKER_SIZE = 32;

const require = createRequire(import.meta.url);

/** Web Mercator position as a fraction of the world map. */
function project([lat, lng]: [number, number]) {
  return {
    x: lng / 360 + 0.5,
    y: 0.5 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / (2 * Math.PI),
  };
}

function checkAddresses() {
  const [[south, west], [north, east]] = mapData.bounds;
  for (const { name, lat, lng } of addresses) {
    if (!(lat > south && lat < north && lng > west && lng < east)) {
      throw new Error(`Die Adresse "${name}" liegt außerhalb der Karte. Sind lat und lng vertauscht?`);
    }
  }
}

function drawSvg() {
  const visible = visiblePoints.map(project);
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
  const marker = readFileSync(new URL('../src/assets/marker.svg', import.meta.url), 'base64');

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
      <defs>
        <image id="marker" x="${-MARKER_SIZE / 2}" y="${-MARKER_SIZE / 2}" width="${MARKER_SIZE}" height="${MARKER_SIZE}" href="data:image/svg+xml;base64,${marker}"/>
      </defs>
      <rect width="100%" height="100%" fill="${GREEN}"/>
      <g opacity="${ROAD_OPACITY}">
        <path d="${path(mapData.buildings)}" fill="${WHITE}" fill-opacity="${BUILDING_OPACITY}"/>
        <g fill="none" stroke="${WHITE}" stroke-linecap="round" stroke-linejoin="round">${roads.join('')}</g>
      </g>
      ${markers.join('')}
      <g font-family="Montserrat" font-weight="600" fill="${WHITE}" stroke="${GREEN}" stroke-linejoin="round" paint-order="stroke">
        <text x="24" y="${HEIGHT - 24}" font-size="28" stroke-width="12">${new URL(SITE).host}</text>
        <text x="${WIDTH - 24}" y="${HEIGHT - 24}" font-size="13" stroke-width="8" text-anchor="end">© OpenStreetMap-Mitwirkende</text>
      </g>
    </svg>`;
}

async function renderPng() {
  const font = require.resolve('@fontsource/montserrat/files/montserrat-latin-600-normal.woff2');
  return new Resvg(drawSvg(), { font: { fontBuffers: [readFileSync(font)] } }).render().asPng();
}

export function shareImage(): Plugin {
  let isBuild = false;

  return {
    name: 'share-image',

    configResolved({ command }) {
      isBuild = command === 'build';
    },

    async buildStart() {
      checkAddresses();

      const wasm = readFileSync(require.resolve('@resvg/resvg-wasm/index_bg.wasm'));
      // Fails when the dev server restarts, because it is initialized already.
      await initWasm(wasm).catch(() => {});
    },

    resolveId(id) {
      if (id === MODULE_ID) return `\0${MODULE_ID}`;
    },

    async load(id) {
      if (id !== `\0${MODULE_ID}`) return;

      const png = await renderPng();
      if (!isBuild) {
        return `export default 'data:image/png;base64,${Buffer.from(png).toString('base64')}'`;
      }
      const asset = this.emitFile({ type: 'asset', name: FILE_NAME, source: png });
      return `export default import.meta.ROLLUP_FILE_URL_${asset}`;
    },

    // Link previews need the absolute URL. The hash in the file name makes
    // WhatsApp & co. fetch the new image after a change.
    transformIndexHtml(_html, { bundle }) {
      const asset = Object.values(bundle ?? {}).find(
        (file) => file.type === 'asset' && file.names.includes(FILE_NAME),
      );
      if (!asset) return;

      const meta = (attrs: Record<string, string>) => ({ tag: 'meta', attrs, injectTo: 'head' as const });
      return [
        meta({ property: 'og:image', content: `${SITE}/${asset.fileName}` }),
        meta({ property: 'og:image:width', content: `${WIDTH}` }),
        meta({ property: 'og:image:height', content: `${HEIGHT}` }),
      ];
    },
  };
}
