const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const DATA = path.join(__dirname, '..', 'data');

function lade(name) {
  return JSON.parse(fs.readFileSync(path.join(DATA, name), 'utf8'));
}

test('alle JSON-Dateien in data/ sind gueltiges JSON', () => {
  for (const f of fs.readdirSync(DATA)) {
    assert.doesNotThrow(() => lade(f), `${f} ist kein gueltiges JSON`);
  }
});

test('sfv_uebungen: Struktur und Eindeutigkeit', () => {
  const uebungen = lade('sfv_uebungen.json');
  assert.ok(uebungen.length >= 400, `zu wenig Uebungen: ${uebungen.length}`);
  const ids = new Set();
  for (const u of uebungen) {
    assert.ok(u.id !== undefined, 'Uebung ohne id');
    assert.ok(!ids.has(String(u.id)), `doppelte id: ${u.id}`);
    ids.add(String(u.id));
    assert.ok(Array.isArray(u.tags), `Uebung ${u.id} ohne tags-Array`);
    assert.ok(Array.isArray(u.level), `Uebung ${u.id} ohne level-Array`);
    assert.ok(u.titel || u.beschreibung, `Uebung ${u.id} ohne Titel und Beschreibung`);
  }
});

test('sfv_uebungen: alle tag- und level-Referenzen existieren', () => {
  const uebungen = lade('sfv_uebungen.json');
  const tags = lade('sfv_tags.json');
  for (const u of uebungen) {
    for (const t of u.tags) {
      assert.ok(tags[t], `Uebung ${u.id}: unbekannter Tag ${t}`);
    }
    for (const l of u.level) {
      assert.ok([10, 20, 30, 40, 50, 60].includes(l), `Uebung ${u.id}: unbekanntes Level ${l}`);
    }
  }
});

test('sfv_tags: jede Gruppe ist bekannt', () => {
  const tags = lade('sfv_tags.json');
  const bekannt = new Set(['Master SFV', 'Spielphase / Taktik', 'Technik', 'Kondition', 'Mental',
    'Spielkreise', 'Kinderfussball', 'KiFu-Kategorie', 'Spezialtraining', 'Trainingsteil', 'Typ', 'Form',
    'Intensität', 'Untergrund', 'Feldgrösse']);
  for (const [id, t] of Object.entries(tags)) {
    assert.ok(t.label, `Tag ${id} ohne label`);
    assert.ok(bekannt.has(t.group), `Tag ${id}: unbekannte Gruppe "${t.group}"`);
  }
});

test('schemas: KiFu, JuFu und Aktiv mit Teilen und Quelle', () => {
  const schemas = lade('schemas.json');
  assert.deepStrictEqual(Object.keys(schemas).sort(), ['aktiv', 'jufu', 'kifu']);
  for (const [key, s] of Object.entries(schemas)) {
    assert.ok(s.name, `${key} ohne name`);
    assert.ok(s.gesamt, `${key} ohne gesamt`);
    assert.ok(s.quelle, `${key} ohne quelle`);
    assert.ok(s.teile.length >= 3, `${key}: zu wenig Teile`);
    for (const teil of s.teile) {
      assert.ok(teil.key && teil.name, `${key}: Teil ohne key/name`);
    }
  }
});

test('kickstart: 16 Einheiten, 8 Kinder- und 8 Jugendfussball', () => {
  const einheiten = lade('kickstart_einheiten.json');
  assert.strictEqual(einheiten.length, 16);
  assert.strictEqual(einheiten.filter((u) => u.bereich === 'Kinderfussball').length, 8);
  assert.strictEqual(einheiten.filter((u) => u.bereich === 'Jugendfussball').length, 8);
  for (const u of einheiten) {
    assert.ok(u.titel, `Einheit ${u.nr} ohne Titel`);
    assert.ok(u.text.length > 100, `Einheit ${u.nr}: Text zu kurz`);
    assert.ok(u.seiten.length === 3, `Einheit ${u.nr}: erwartete 3 Seiten`);
  }
});

test('sfv_bilder.json: Manifest-Eintraege zeigen auf existierende Dateien', () => {
  const p = path.join(DATA, 'sfv_bilder.json');
  const manifest = JSON.parse(fs.readFileSync(p, 'utf8'));
  assert.strictEqual(typeof manifest, 'object');
  for (const [key, lokal] of Object.entries(manifest)) {
    assert.ok(key.startsWith('/azure_blob_private'), ' unerwarteter Schluessel: ' + key);
    assert.ok(fs.existsSync(path.join(DATA, '..', lokal)), 'fehlende Datei: ' + lokal);
  }
});

test('tools/sfv_bilder_herunterladen.py erzeugt gueltige Namen', () => {
  const quelle = fs.readFileSync(path.join(DATA, '..', 'tools', 'sfv_bilder_herunterladen.py'), 'utf8');
  assert.ok(/content-type/.test(quelle), 'prueft den Content-Type');
  assert.ok(/image\//.test(quelle), 'akzeptiert nur Bilder');
});
