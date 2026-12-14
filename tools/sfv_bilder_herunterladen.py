"""Lade alle SFV-Uebungsskizzen von clubcorner.ch in assets/sfv/ und schreibe data/sfv_bilder.json.

Laufzeit-Umgebung: GitHub Actions (workflow_dispatch). Bereits vorhandene Dateien
werden uebersprungen, damit erneute Laeufe nur fehlende Bilder nachladen.

Die Skizzen sind anmeldepflichtig: Das optionale Umgebungsvariable
CLUBCORNER_COOKIE (GitHub-Secret) enthaelt den Cookie-Header einer
angemeldeten clubcorner.ch-Sitzung und wird mit jedem Request gesendet.
"""
import json
import os
import re
import sys
import time
from pathlib import Path
from urllib.parse import unquote, urlparse
from urllib.request import Request, build_opener

ROOT = Path(__file__).resolve().parent.parent
BILDER_ORDNER = ROOT / "assets" / "sfv"
QUELLE = ROOT / "data" / "sfv_uebungen.json"
MANIFEST = ROOT / "data" / "sfv_bilder.json"
BASIS = "https://www.clubcorner.ch"
HEADER = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15"}


def datei_name(pfad):
    fp = unquote(urlparse(pfad).query.split("fp=", 1)[1]) if "fp=" in pfad else pfad
    return re.sub(r"[^A-Za-z0-9._-]+", "_", fp).strip("_")


def diagnose(daten, url):
    titel = re.search(r"<title[^>]*>([^<]{0,120})", daten[:4000].decode("utf-8", "replace"), re.I)
    print("HTML-Antwort von", url, "->", titel.group(1).strip() if titel else "kein Titel")


def main():
    uebungen = json.loads(QUELLE.read_text(encoding="utf-8"))
    pfade = sorted({u["bild"] for u in uebungen if u.get("bild")})
    BILDER_ORDNER.mkdir(parents=True, exist_ok=True)
    alt = json.loads(MANIFEST.read_text(encoding="utf-8")) if MANIFEST.exists() else {}
    manifest = dict(alt)
    ok, fehler = 0, []
    kopf = dict(HEADER)
    cookie = os.environ.get("CLUBCORNER_COOKIE", "").strip()
    if cookie:
        kopf["Cookie"] = cookie
        print("Sitzungs-Cookie wird mitgesendet (", len(cookie), "Zeichen )")
    else:
        print("WARNUNG: kein CLUBCORNER_COOKIE gesetzt - vermutlich nur Login-Seiten als Antwort")
    oeffner = build_opener()
    for i, pfad in enumerate(pfade, 1):
        lokal = manifest.get(pfad)
        if lokal and (ROOT / lokal).exists() and (ROOT / lokal).stat().st_size > 0:
            continue
        name = "sfv_" + datei_name(pfad)
        ziel = BILDER_ORDNER / name
        try:
            anfrage = Request(BASIS + pfad, headers=kopf)
            with oeffner.open(anfrage, timeout=30) as antwort:
                typ = antwort.headers.get("content-type", "")
                url = antwort.geturl()
                daten = antwort.read()
            if not typ.startswith("image/"):
                if i <= 2:
                    diagnose(daten, url)
                raise ValueError("kein Bild: " + typ)
            ziel.write_bytes(daten)
            manifest[pfad] = "assets/sfv/" + name
            ok += 1
        except Exception as exc:
            fehler.append((pfad, str(exc)))
            manifest.pop(pfad, None)
        if i % 40 == 0:
            print(f"{i}/{len(pfade)} verarbeitet, {ok} geladen")
        time.sleep(0.15)
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=1, sort_keys=True), encoding="utf-8")
    print(f"Fertig: {ok} neu geladen, {len(fehler)} fehlgeschlagen, {len(manifest)} im Manifest")
    for pfad, exc in fehler[:10]:
        print("FEHLER", pfad, exc)
    if fehler:
        sys.exit(1)


if __name__ == "__main__":
    main()
