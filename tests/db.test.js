const test = require('node:test');
const assert = require('node:assert');

const speicher = {};
globalThis.localStorage = {
  getItem: (k) => (k in speicher ? speicher[k] : null),
  setItem: (k, v) => { speicher[k] = String(v); },
  removeItem: (k) => { delete speicher[k]; }
};
globalThis.window = {};

const SB = require('../js/db.js');

test('store.read liefert Fallback bei leerem Speicher', () => {
  assert.deepStrictEqual(SB.store.read('nix', []), []);
  assert.strictEqual(SB.store.read('nix2', 42), 42);
  assert.strictEqual(SB.store.read('nix3', null), null);
});

test('store.write/read schreibt und liest JSON zurueck', () => {
  const teams = [{ id: 'a1', name: 'FC Test', schema: 'kifu' }];
  SB.store.write('teams', teams);
  assert.deepStrictEqual(SB.store.read('teams', []), teams);
});

test('store ueberlebt Neuanbindung (simulierter App-Neustart)', () => {
  SB.store.write('merkliste', [3, 87]);
  delete require.cache[require.resolve('../js/db.js')];
  const neu = require('../js/db.js');
  assert.deepStrictEqual(neu.store.read('merkliste', []), [3, 87]);
});

test('store.read toleriert korrupten Speicherinhalt', () => {
  speicher['sb_kaputt'] = '{kein json';
  assert.deepStrictEqual(SB.store.read('kaputt', 'fallback'), 'fallback');
});

test('uid erzeugt eindeutige Schluessel', () => {
  const ids = new Set(Array.from({ length: 200 }, () => SB.store.uid()));
  assert.strictEqual(ids.size, 200);
});

test('SB.medien ist definiert und laden loest ohne IndexedDB zu null auf', () => {
  assert.strictEqual(typeof SB.medien.speichern, 'function');
  assert.strictEqual(typeof SB.medien.laden, 'function');
  return SB.medien.laden('egal').then((r) => assert.strictEqual(r, null));
});
