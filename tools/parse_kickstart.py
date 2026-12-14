"""Extract the SFV Kickstart trainingsplanung (Kinder-/Jugendfussball) into JSON.

Input:  path to Broschuere_Verein_Kickstart_DE.pdf
Output: data/kickstart_einheiten.json   (16 fertige Trainingseinheiten)
        data/schemas_kickstart.json     (Originaltext der Trainingsschemas)
"""
import json
import re
import sys
from pathlib import Path

from pypdf import PdfReader


def clean(t):
    t = t.replace("\u2019", "'").replace("\u2018", "'")
    t = re.sub(r"[ \t]+", " ", t)
    return "\n".join(line.strip() for line in t.split("\n") if line.strip())


def parse_unit(reader, pages, bereich, nr):
    text = clean("\n".join(reader.pages[p].extract_text() or "" for p in pages))
    m = re.search(r"TRAININGSEINHEIT \d+:\s*(.+)", text)
    titel = m.group(1).strip() if m else f"Einheit {nr}"
    mk = re.search(r"KATEGORIE\s*\n(.+?)\n\s*(?:Kinder-|Jugend-|Kinderfussball|Jugendfussball)", text)
    mz = re.search(r"\nZIEL\s*\n(.*?)\nFRAGEN\b", text, re.S)
    mf = re.search(r"\nFRAGEN\s*\n(.*?)(?=\nKATEGORIE\n|\nZIEL\n|\n\d+'|\nAuffange)", text, re.S)
    return {
        "nr": nr,
        "bereich": bereich,
        "titel": titel,
        "kategorie": mk.group(1).strip() if mk else "",
        "ziel": re.sub(r"\n", " ", mz.group(1)).strip() if mz else "",
        "fragen": mf.group(1).strip() if mf else "",
        "text": text,
        "seiten": [p + 1 for p in pages],
    }


def main():
    src = Path(sys.argv[1])
    reader = PdfReader(src)
    units = [parse_unit(reader, [s, s + 1, s + 2], "Kinderfussball", i + 1)
             for i, s in enumerate(range(9, 33, 3))]
    units += [parse_unit(reader, [s, s + 1, s + 2], "Jugendfussball", i + 9)
              for i, s in enumerate(range(36, 60, 3))]

    schemas = {key: clean(reader.pages[p].extract_text() or "")
               for key, p in {"kinderfussball": 7, "jugendfussball": 35}.items()}

    out = Path(__file__).resolve().parent.parent / "data"
    out.mkdir(exist_ok=True)
    (out / "kickstart_einheiten.json").write_text(
        json.dumps(units, ensure_ascii=False, indent=1), encoding="utf-8")
    (out / "schemas_kickstart.json").write_text(
        json.dumps(schemas, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(units)} Einheiten -> {out}")


if __name__ == "__main__":
    main()
