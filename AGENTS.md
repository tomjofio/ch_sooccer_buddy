# AGENTS.md – Richtlinien für Agenten und Mitarbeitende

SoccerBuddy ist eine installierbare PWA zur Fussball-Trainingsplanung mit der SFV-Übungsbibliothek.
Vanilla JS, **kein Build-Schritt**, keine Laufzeit-Abhängigkeiten. Zielgeräte: iPhone (primär), Android, Desktop.

## Grundregeln

- **Nie direkt auf `main` pushen.** Jede Änderung über einen Branch `vibe/<slug>-<suffix>` und einen Pull Request.
- **Kleinste korrekte Änderung.** Keine ungenutzten Abstraktionen, kein Umbau über den Auftrag hinaus.
- **Keine neuen Abhängigkeiten** (npm wie Laufzeit), ohne dass der Auftrag es ausdrücklich verlangt.
  Test-Runner ist der eingebaute `node:test`, Linting via `node --check` – ohne node_modules.
- **UI-Texte auf Deutsch (Schweiz)**: «ss» statt «ß», Anrede «du».
- **Keine Kommentare im Code**, ausser wo ein Nichtoffensichtliches wirklich erklärt werden muss.
- **Keine Secrets** committen oder loggen. Es gibt keine – das halten wir so: die App ist rein lokal
  (localStorage), kein Backend, keine Analytics, keine External Requests ausser clubcorner.ch-Medienlinks.

## Definition of Done

Ein PR ist fertig, wenn:

1. `npm test` grün ist (Testsuiten: Daten, Assets, Kernlogik, Speicher).
2. `npm run check` grün ist (Syntax aller JS-Dateien).
3. Die geänderten Abläufe manuell gegen einen iPhone-Viewport (390×844, Safari) geprüft wurden
   – bei UI-Änderungen im PR beschreiben: was geprüft, wie.
4. Offline-Verhalten intakt ist: bei Änderungen am Dateibestand den `CACHE`-Namen in `sw.js`
   hochzählen **und** die `ASSETS`-Liste aktualisieren (dazu gibt es einen Test).
5. Keine unbeabsichtigten Dateien committet (nur geänderte Pfade stagen, nie `git add -A`).

## Architektur

```
index.html                Einstieg, Tabs/Navigation
js/core.js                Reine, DOM-freie Logik (esc, Filter-Helfer, Konstanten) -> unit-getestet
js/db.js                  Lokaler Speicher (localStorage-Wrapper) + Download-Helfer -> unit-getestet
js/app.js                 Views und Interaktion (DOM-gebunden, bewusst nicht unit-getestet)
css/styles.css            Layout inkl. @media print für den PDF-Export
data/*.json               SFV-Übungen (412), Tag-Taxonomie, Schemas, Kickstart-Einheiten
tools/*.py                Extraktion der SFV-Quellen (beautifulsoup4, pypdf) – nur offline ausführen
tests/                    node:test-Suiten (siehe npm test)
.github/workflows/ci.yml  CI: Syntax + Tests bei jedem Push/PR
```

Konventionen:

- **Daten in `data/` nicht von Hand editieren** – sie werden von `tools/` aus den SFV-Quellen generiert.
- Neue reine Logik gehört nach `js/core.js` und bekommt einen Test in `tests/core.test.js`.
- DOM-Code bleibt in `js/app.js`; Views sind Funktionen `viewX()`, gerendert via `render()`.
- Zustand liegt in `SB.store` (localStorage, Schlüsselpräfix `sb_`). Datenmodell-Änderungen müssen
  abwärtskompatibel bleiben (alt installierte Geräte laden neue JSON-Strukturen nicht nach).

## Übungsbibliothek / SFV-Medien

- Übungsdaten: `data/sfv_uebungen.json`; Medien (Skizzen/Videos) liegen login-geschützt auf clubcorner.ch –
  die App verlinkt sie nur, lädt sie nie selbst. Genau so bleiben.
- Neue Übungen aus frischem HTML: `python3 tools/parse_uebungsbibliothek.py <datei>`.

## Pull Requests

- Titel prägnant, Beschreibung: Summary + Verification (was wurde geprüft).
- Template folgt dem Repo-Standard (Summary/Verification), wenn keines existiert.
- CI muss grün sein, bevor um Review gebeten wird.
