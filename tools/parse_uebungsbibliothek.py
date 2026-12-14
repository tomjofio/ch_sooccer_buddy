"""Parse the clubcorner.ch Uebungsbibliothek HTML export into structured JSON.

Input:  path to the saved HTML page (trainers/uebungsbibliothek index)
Output: data/sfv_uebungen.json
        data/sfv_tags.json      (metadata taxonomy: id -> label, group)
"""
import json
import re
import sys
from pathlib import Path

from bs4 import BeautifulSoup

GROUPS = {
    2: "Master SFV",
    3: "Spielphase / Taktik",
    4: "Technik",
    5: "Kondition",
    6: "Mental",
    7: "Spielkreise",
    8: "Kinderfussball",
    9: "Spezialtraining",
    10: "Trainingsteil",
    11: "Typ",
    12: "Form",
    13: "Intensität",
    14: "Untergrund",
    15: "Feldgrösse",
    16: "KiFu-Kategorie",
}

EXTRA_TAGS = {
    101: {"label": "E / FF-11", "group": "KiFu-Kategorie"},
    102: {"label": "F / FF-9", "group": "KiFu-Kategorie"},
    103: {"label": "G / FF-7", "group": "KiFu-Kategorie"},
    284: {"label": "Auffangen", "group": "Trainingsteil"},
    290: {"label": "Kleinfeld", "group": "Feldgrösse"},
}


def extract_tags(soup):
    tags = {}
    for label in soup.select("label.checkbox-button"):
        m = re.search(r"metadaten_(\d+)", label.get("for", ""))
        if not m:
            continue
        kat = int(re.search(r"kategorie-(\d+)", " ".join(label.get("class", []))).group(1))
        tags[int(m.group(1))] = {"label": label.get_text(strip=True), "group": GROUPS.get(kat, str(kat))}
    tags.update(EXTRA_TAGS)
    return tags


def text_of(el):
    return re.sub(r"\s+", " ", el.get_text(" ", strip=True)).strip()


def parse_exercise(div):
    ex = {
        "id": int(div["data-id"]),
        "level": [int(x) for x in re.findall(r"\d+", div.get("data-level", "[]"))],
        "tags": [],
    }
    for attr, val in div.attrs.items():
        m = re.match(r"data-thema-(\d+)", attr)
        if m:
            ex["tags"] += [int(x) for x in re.findall(r"\d+", val)]
    rows = div.select("div.row-fluid")
    # Row 1: title + short description
    if rows:
        title_box = rows[0].select_one(".uebung-titel")
        if title_box:
            parts = [text_of(p) for p in title_box.find_all("p")]
            ex["titel"] = parts[0] if parts else text_of(title_box)
            ex["untertitel"] = parts[1] if len(parts) > 1 else ""
        desc = rows[0].select_one(".span7")
        ex["beschreibung"] = text_of(desc) if desc else ""
    # Row 2: duration + organisatorisches
    if len(rows) > 1:
        dur = rows[1].select_one(".span3")
        if dur:
            ex["dauer"] = text_of(dur)
        orga = rows[1].select_one(".span7")
        if orga:
            ex["organisation"] = text_of(orga)
    # Collapse block: badges, media, coaching
    collapse = div.select_one("div.collapse")
    if collapse:
        badge_box = collapse.select_one(".span12")
        if badge_box:
            ex["badges"] = [b.get_text(strip=True) for b in badge_box.select(".badge")]
        img = collapse.select_one("img[src*='azure_blob']")
        if img:
            ex["bild"] = img["src"]
        vid = collapse.select_one("video[src]")
        if vid:
            ex["video"] = vid["src"]
        coaching = {}
        current = None
        for el in collapse.descendants:
            if getattr(el, "attrs", None) is not None:
                classes = el.get("class") or []
                if "uebung-feldtitel" in classes and el.name == "span":
                    current = text_of(el)
                    coaching.setdefault(current, "")
                    continue
            if current and isinstance(el, str):
                t = re.sub(r"\s+", " ", str(el)).strip()
                if t:
                    coaching[current] = (coaching[current] + " " + t).strip()
        ex["coaching"] = {
            k: v[len(k):].strip() if v.startswith(k) else v
            for k, v in coaching.items()
            if v and v != k
        }
    return ex


def main():
    src = Path(sys.argv[1])
    html = src.read_text(encoding="utf-8", errors="replace")
    soup = BeautifulSoup(html, "html.parser")

    tags = extract_tags(soup)
    exercises = [parse_exercise(div) for div in soup.select("div.uebung-container")]
    exercises = [
        e for e in exercises
        if e.get("titel") or e.get("beschreibung") or e.get("badges") or e.get("bild")
    ]
    exercises.sort(key=lambda e: e["id"])

    out = Path(__file__).resolve().parent.parent / "data"
    out.mkdir(exist_ok=True)
    (out / "sfv_uebungen.json").write_text(
        json.dumps(exercises, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    (out / "sfv_tags.json").write_text(
        json.dumps(tags, ensure_ascii=False, indent=1, sort_keys=True), encoding="utf-8"
    )
    print(f"{len(exercises)} Uebungen, {len(tags)} Tags -> {out}")


if __name__ == "__main__":
    main()
