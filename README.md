# Talkdown

Talkshow-Debatten als Prügelspiel: Die Argumente einer Sendung werden auf ihren Kern gekürzt und treten als Schläge gegeneinander an. Die Art des Arguments bestimmt die Art des Schlags, Stärke und Wahrheitsgehalt bestimmen, wie hart er trifft.

Seite: https://christianwiedemann.github.io/talkdown/

## Aufbau

- `data/<Video-ID>/fight.json` beschreibt einen Kampf vollständig (Kämpfer, Runden, Schläge, Wertung).
- `render/` enthält den einen Renderer für alle Kämpfe (three.js), `render.py` baut daraus die Seite nach `out/site`.
- `schema/` und `themes/` sind Entwürfe für ein darstellungsneutrales Debattenformat.
- `fetch_transcript.py`, `fetch_heads.py`, `make_heads.py` holen Mitschrift und Porträts.

## Bauen

```
python3 render.py --standalone
python3 -m http.server -d out/site
```

## Hinweise

- Die Zuordnung der Aussagen zu den Sprechern ist aus Mitschriften ohne Sprecherkennung abgeleitet und von Hand gekürzt; sie kann Fehler enthalten. Die Wertung beurteilt die Form der Argumente, nicht die politische Position.
- Ein Faktencheck der Aussagen hat noch nicht stattgefunden.

## Fremdmaterial

- Figuren und Bewegungen: Quaternius, Universal Animation Library (CC0).
- Porträts: Wikimedia Commons, CC BY-SA; Urheber und Lizenz je Bild in `assets/heads/raw/meta.json` und auf der Seite unter „Bildnachweis“. Die Köpfe sind bearbeitete Ausschnitte.
