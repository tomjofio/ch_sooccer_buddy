const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

test('index.html referenziert nur existierende lokale Dateien', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="([^"#][^"]*)"/g)].map((m) => m[1])
    .filter((u) => !u.startsWith('http'));
  assert.ok(refs.length >= 6, 'zu wenige Referenzen in index.html');
  for (const ref of refs) {
    assert.ok(fs.existsSync(path.join(ROOT, ref)), `fehlende Datei: ${ref}`);
  }
});

test('sw.js ASSETS-Liste entspricht dem Dateibestand', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const assets = [...sw.matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]);
  assert.ok(assets.length >= 10, 'ASSETS unvollstaendig');
  for (const a of assets) {
    assert.ok(fs.existsSync(path.join(ROOT, a)), `ASSETS listet fehlende Datei: ${a}`);
  }
  const lokaleJs = fs.readdirSync(path.join(ROOT, 'js')).map((f) => 'js/' + f);
  for (const f of lokaleJs) {
    assert.ok(assets.includes(f), `js/${f} fehlt in sw.js ASSETS (Cache-Buster erhoehen!)`);
  }
});

test('sw.js ASSETS enthaelt alle data-Dateien', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const daten = fs.readdirSync(path.join(ROOT, 'data')).map((f) => 'data/' + f);
  for (const f of daten) {
    assert.ok(sw.includes(f), `data/${f} fehlt im Service-Worker-Cache`);
  }
});

test('manifest ist gueltig und Icons existieren', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  assert.strictEqual(manifest.display, 'standalone');
  assert.ok(manifest.start_url === './index.html');
  for (const icon of manifest.icons) {
    assert.ok(fs.existsSync(path.join(ROOT, icon.src)), `Icon fehlt: ${icon.src}`);
  }
  assert.ok(fs.existsSync(path.join(ROOT, 'assets', 'icon-180.png')), 'apple-touch-icon fehlt');
});
