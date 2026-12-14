# SoccerBuddy – Fussballtraining planen

Mobile Web-App (PWA) zur Planung von Fussballtrainings und deren Jahresplanung für Teams –
installierbar auf dem iPhone (und Android) wie eine normale App, offlinefähig.

## Funktionen

- **Übungsbibliothek**: 412 Übungen aus der [clubcorner.ch-Übungsbibliothek des SFV](https://www.clubcorner.ch/) sind
  eingebaut (Titel, Beschreibung, Organisation, Dauer, Coaching, Tags, Niveau). Dazu Textsuche und Filter
  (Niveau 1–6, Spielphase/Taktik, Technik, Kondition, Mental, Spielkreise, Kinderfussball, Trainingsteil, Typ, Form, …).
- **Teams**: beliebig viele Teams, je mit Stufe (KiFu G/F/E, JuFu, Aktiv) und passendem Trainingsschema.
- **Trainings-Schemas**: Kinderfussball (Auffangen – Einleitung – Hauptteil «Fussball spielen lernen / Vielseitigkeit
  erleben / Fussball spielen» – Ausklang), Jugendfussball (Einstieg – Hauptteil – Abschluss) und
  Erwachsenenfussball, jeweils mit Zeitangaben (Quellen: SFV Manual Kinderfussball, SFV Kickstart-Broschüre).
- **Trainingsplanung**: Trainings nach Schema anlegen, Übungen pro Trainingsteil einklicken (inkl. Dauer und Notizen),
  Reihenfolge ändern, Gesamtzeit wird automatisch gerechnet.
- **Kickstart-Vorlagen**: 16 fertige Trainingseinheiten (8 Kinderfussball FF-7–FF-11, 8 Jugendfussball) aus der
  SFV-Broschüre «Kickstart – Trainingsplanung Kinder- und Jugendfussball», per Tastendruck als Training übernehmen.
- **Jahresplanung**: Phasen pro Team (z.B. Vorbereitung, Meisterschaft, Winterpause) mit Zeitraum, Ziel und Schwerpunkten.
- **Teilen & Import**: Trainings als Datei exportieren (auch via iOS-Teilen-Menü) und in eine andere lokale
  SoccerBuddy-Installation importieren – mitgegebene Übungen werden automatisch als eigene Übungen angelegt.
- **PDF-Export**: Training öffnen → «PDF / Drucken» → im iOS-Druckdialog «Als PDF sichern».
- **Eigene Übungen & externe Links**: eigene Übungen anlegen, Links (z.B. andere Übungssammlungen) pro Team oder global.

## SFV-Übungsbibliothek (Login)

Die Skizzen und Videos der SFV-Übungen sind login-geschützt und liegen auf clubcorner.ch. Jeder lizenzierte
Trainer hat dort einen Zugang. In der App:

1. einmalig in Safari auf **clubcorner.ch** anmelden (Safari speichert die Anmeldung dauerhaft),
2. in der Übung «Skizze/Video auf clubcorner.ch öffnen» antippen – die Medien öffnen sich angemeldet.

Die Übungsdaten (Text, Tags, Dauer, Coaching) sind in der App vollständig offline enthalten
(`data/sfv_uebungen.json`, extrahiert mit `tools/parse_uebungsbibliothek.py`).

## Installation auf dem iPhone

1. App-URL in **Safari** öffnen (z.B. GitHub Pages, siehe unten).
2. **Teilen** (Quadrat mit Pfeil) → **«Zum Home-Bildschirm»** → Hinzufügen.
3. Die App startet danach wie eine normale App, auch offline (Service Worker).

## Hosting (GitHub Pages)

Die App ist reines HTML/JS ohne Build-Schritt. Pages aktivieren:

> Settings → Pages → Source: *Deploy from a branch* → Branch `main`, Ordner `/ (root)` → Save.

Die App ist danach unter `https://<user>.github.io/ch_sooccer_buddy/` erreichbar und von dort installierbar.

## Daten aktualisieren / erweitern

```bash
# Übungsbibliothek aus gespeichertem HTML der clubcorner.ch-Übungsbibliothek:
python3 tools/parse_uebungsbibliothek.py <pfad-zur-html-datei>     # -> data/sfv_uebungen.json, data/sfv_tags.json

# Kickstart-Trainingseinheiten + Schemas:
python3 tools/parse_kickstart.py <pfad-zu-Broschuere_Verein_Kickstart_DE.pdf>
```

Benötigt: `pip install beautifulsoup4 pypdf`.

## Struktur

```
index.html, css/, js/       App (Vanilla JS, kein Build)
sw.js, manifest.webmanifest Offline-Fähigkeit & Installation
data/                       Übungen, Tags, Schemas, Kickstart-Einheiten (JSON)
tools/                      Extraktionsskripte für die SFV-Quellen
assets/                     App-Icons
```

## Datenschutz

Alle persönlichen Daten (Teams, Trainings, Jahresplan, Einstellungen) bleiben ausschliesslich lokal auf dem
Gerät (localStorage). Es gibt keine Server, keine Analyse und keine Übertragung.
