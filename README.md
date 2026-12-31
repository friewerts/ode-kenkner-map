# Oldsumer Kenkner Karte

Interaktive Karte fürs *ütj to kenknen* in Oldsum auf Föhr: <https://kenknen.oldsum.de>

Wege und Häuser kommen aus OpenStreetMap und liegen fest in der App. Es gibt also
keinen Kartendienst, keinen API-Key und keine Anfragen an Dritte. Nach dem ersten
Besuch funktioniert die Karte auch offline.

## Adressen ändern

`src/data/addresses.json` bearbeiten und nach `main` pushen, das geht auch direkt auf
GitHub. Die Koordinaten bekommt man zum Beispiel per Rechtsklick in Google Maps, erst
`lat`, dann `lng`.

Das Bild für „Karte teilen“ und die Link-Vorschau entsteht bei jedem Build automatisch
aus diesen Adressen.

## Kartendaten aktualisieren

Nur nötig, wenn sich in OpenStreetMap etwas geändert hat, etwa durch neue Häuser:

```sh
npm run update-map
```

Das Skript überschreibt `src/data/oldsum-map.json`. Den Ausschnitt legt `BOUNDS` in
`scripts/update-map-data.mjs` fest.

## Entwicklung

```sh
npm install
npm run dev      # lokaler Server
npm run lint
npm run build    # Produktions-Build nach dist/
```

| Was | Wo |
| --- | --- |
| Straßenbreiten, Deckkraft von Straßen und Häusern | `src/components/Map/style.ts` |
| Hintergrund, Popups, Buttons | `src/index.css` |
| Teilen-Bild | `scripts/share-image.ts` |
| App-Icon | Original in `design/`, verkleinerte Fassungen in `public/` |

Jeder Push auf `main` wird über GitHub Actions auf GitHub Pages veröffentlicht.

## Lizenz der Kartendaten

© OpenStreetMap-Mitwirkende, [ODbL](https://www.openstreetmap.org/copyright). Der Hinweis
auf der Karte und im Teilen-Bild muss sichtbar bleiben.
