// Downloads the roads and buildings around Oldsum from OpenStreetMap and stores
// them in src/data/oldsum-map.json. The app draws its map from that file, so it
// needs neither a tile server nor an API key.
//
// Run `npm run update-map` when something changed in OpenStreetMap.

import { writeFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';

const BOUNDS = { south: 54.707, west: 8.415, north: 54.7535, east: 8.495 };

// Public Overpass servers. Each is overloaded now and then, so try them in turn.
const ROUNDS = 5;
const SERVERS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const ROAD_KINDS = {
  path: ['path', 'footway', 'cycleway', 'bridleway', 'steps'],
  lane: ['service', 'track'],
  street: ['residential', 'unclassified', 'living_street', 'pedestrian'],
  main: ['primary', 'secondary', 'tertiary'],
};

const QUERY = `
  [out:json][timeout:60][bbox:${BOUNDS.south},${BOUNDS.west},${BOUNDS.north},${BOUNDS.east}];
  (
    way["highway"]["access"!~"^(private|no)$"];
    way["building"];
  );
  out tags geom;
`;

async function query(server) {
  const response = await fetch(server, {
    method: 'POST',
    headers: { 'User-Agent': 'osm-map-data-script/1.0' },
    body: new URLSearchParams({ data: QUERY }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const data = await response.json();
  // Overpass reports timeouts with status 200, no data and a remark.
  if (data.remark) throw new Error(data.remark);
  return data;
}

async function download() {
  for (let round = 1; round <= ROUNDS; round++) {
    for (const server of SERVERS) {
      try {
        return await query(server);
      } catch (error) {
        console.warn(`${server}: ${error.cause?.message ?? error.message}`);
      }
    }
    if (round < ROUNDS) {
      console.warn('All servers are busy, trying again in 15 seconds …');
      await sleep(15_000);
    }
  }
  throw new Error('No Overpass server answered, please try again later.');
}

// Six decimals are about 10 cm, enough for right-angled houses at the highest zoom.
const toLine = (way) => way.geometry.map(({ lat, lon }) => [+lat.toFixed(6), +lon.toFixed(6)]);

// One way per line keeps the diff readable when the map gets updated.
const toJson = (lines) => `[\n${lines.map((line) => JSON.stringify(line)).join(',\n')}\n]`;

const { elements, osm3s } = await download();

const highways = elements.filter((way) => way.tags.highway);
const buildings = elements.filter((way) => way.tags.building).map(toLine);

// Fragments that touch no other road would only look like scratches on the map.
const toKey = ({ lat, lon }) => `${lat},${lon}`;
const usage = new Map();
for (const way of highways) {
  for (const key of new Set(way.geometry.map(toKey))) usage.set(key, (usage.get(key) ?? 0) + 1);
}
const isConnected = (way) => way.geometry.some((point) => usage.get(toKey(point)) > 1);

const roads = Object.entries(ROAD_KINDS).map(([kind, types]) => ({
  kind,
  lines: highways.filter((way) => types.includes(way.tags.highway) && isConnected(way)).map(toLine),
}));

if (!buildings.length || roads.some(({ lines }) => !lines.length)) {
  throw new Error('The download looks incomplete, keeping the existing map data.');
}

await writeFile(
  new URL('../src/data/oldsum-map.json', import.meta.url),
  `{
"source": "© OpenStreetMap contributors, ODbL 1.0, ${osm3s.timestamp_osm_base}",
"bounds": [[${BOUNDS.south}, ${BOUNDS.west}], [${BOUNDS.north}, ${BOUNDS.east}]],
"roads": {
${roads.map(({ kind, lines }) => `"${kind}": ${toJson(lines)}`).join(',\n')}
},
"buildings": ${toJson(buildings)}
}
`,
);

console.log(`Saved ${buildings.length} buildings, ${roads.map(({ kind, lines }) => `${lines.length} ${kind}`).join(', ')}.`);
