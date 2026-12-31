# Oldsumer Kenkner Karte

Interaktive Karte fürs *ütj to kenknen* in Oldsum auf Föhr: <https://kenknen.oldsum.de>

Wege und Häuser kommen aus OpenStreetMap und liegen fest in der App. Es gibt also
keinen Kartendienst, keinen API-Key und keine Anfragen an Dritte. Nach dem ersten
Besuch funktioniert die Karte auch offline.

## Häuser eintragen und freigeben

Auf der Karte „Bei uns kann man kenknern“ antippen, dann das eigene Haus, und den Namen
eintragen. Bis zur Freigabe ist der Eintrag nur auf dem eigenen Gerät zu sehen, mit dem
Hinweis „wartet auf Freigabe“.

Freigegeben wird unter <https://kenknen.oldsum.de/verwalten>. Dort lassen sich Häuser auch
umbenennen, verschieben, löschen und selbst eintragen. Alles gilt sofort. Das Bild für
„Karte teilen“ und die Link-Vorschau ändert sich automatisch mit.

Ein neues Passwort für die Verwaltung erzeugt dieser Befehl im laufenden Container. Das
bisherige gilt danach nicht mehr:

```sh
node server/cli.ts password
```

Wenn ein Haus auf Freigabe wartet, kommt eine Nachricht über [ntfy](https://ntfy.sh),
aber ohne Namen.

## Betrieb

Ein kleiner Node-Server liefert die Karte aus und speichert die Häuser in einer
SQLite-Datenbank. Jeder Push auf `main` wird geprüft und landet als Image
`ode-kenkner-map:latest` in der Registry, der Server aktualisiert sich dann selbst.

Dafür braucht das Repository drei Secrets: `NEXUS_REGISTRY` (nur der Hostname),
`NEXUS_USERNAME` und `NEXUS_PASSWORD`.

Das Image erwartet ein Volume unter `/data`, dort liegt die Datenbank. Eine neue
Datenbank beginnt mit den Häusern aus `server/addresses.json`. Einstellungen:

| Variable | Bedeutung |
| --- | --- |
| `NTFY_URL` | Adresse des ntfy-Themas, zum Beispiel `https://ntfy.sh/ein-geheimer-name`. Ohne sie gibt es keine Nachrichten. |
| `PROXIES` | Anzahl der Reverse-Proxys vor dem Server, damit er die Einträge pro Gerät begrenzen kann. Standard: `0` |
| `PORT` | Standard: `3000` |

## Entwicklung

Nötig ist Node.js ab Version 24.

```sh
npm install
npm run password   # Passwort für die lokale Verwaltung
npm run dev        # lokaler Server, die Datenbank liegt in data/
npm run lint
npm test
npm run build      # Produktions-Build nach dist/
npm start          # Server mit dem Produktions-Build
```

| Was | Wo |
| --- | --- |
| Server, Datenbank, Teilen-Bild | `server/` |
| Kartendaten, Straßenbreiten, Deckkraft von Straßen und Häusern | `shared/` |
| Karte und Verwaltung | `src/` |
| App-Icon | Original in `design/`, verkleinerte Fassungen in `public/` |

### Kartendaten aktualisieren

Nur nötig, wenn sich in OpenStreetMap etwas geändert hat, etwa durch neue Häuser:

```sh
npm run update-map
```

Das Skript überschreibt `shared/oldsum-map.json`. Den Ausschnitt legt `BOUNDS` in
`scripts/update-map-data.mjs` fest.

## Lizenz der Kartendaten

© OpenStreetMap-Mitwirkende, [ODbL](https://www.openstreetmap.org/copyright). Der Hinweis
auf der Karte und im Teilen-Bild muss sichtbar bleiben.
