import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import { mapData } from '../../../shared/map';
import { BUILDING_OPACITY, ROADS, ROAD_OPACITY, WHITE, roadStroke } from '../../../shared/style';

const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende';

/** Draws the bundled roads and buildings, so no tile server is involved. */
const Basemap: React.FC = () => {
  const map = useMap();

  useEffect(() => {
    const shared = { interactive: false, smoothFactor: 0 };

    const buildings = L.polygon(
      mapData.buildings.map((outline) => [outline]),
      { ...shared, stroke: false, fillColor: WHITE, fillOpacity: BUILDING_OPACITY, attribution: ATTRIBUTION },
    );
    const roads = ROADS.map((road) => L.polyline(mapData.roads[road.kind], { ...shared, color: WHITE }));

    const scaleRoads = () => {
      roads.forEach((line, i) => {
        const { width, dashes } = roadStroke(ROADS[i], map.getZoom());
        line.setStyle({ weight: width, dashArray: dashes });
      });
    };

    // Set for all lines together, because they would add up to brighter spots at junctions.
    map.getPane('overlayPane')!.style.opacity = `${ROAD_OPACITY}`;

    const basemap = L.layerGroup([buildings, ...roads]).addTo(map);
    scaleRoads();
    map.on('zoomend', scaleRoads);

    return () => {
      map.off('zoomend', scaleRoads);
      basemap.remove();
    };
  }, [map]);

  return null;
};

export default Basemap;
