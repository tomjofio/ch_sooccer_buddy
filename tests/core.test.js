const test = require('node:test');
const assert = require('node:assert');
const core = require('../js/core.js');

test('esc maskiert HTML-Sonderzeichen', () => {
  assert.strictEqual(core.esc('a < b & c "d"'), 'a &lt; b &amp; c &quot;d&quot;');
  assert.strictEqual(core.esc('<script>'), '&lt;script&gt;');
  assert.strictEqual(core.esc('unveraendert'), 'unveraendert');
});

test('enthaeltAlle prueft Teilmengen', () => {
  const set = new Set([1, 2, 3]);
  assert.ok(core.enthaeltAlle(set, [1, 2]));
  assert.ok(core.enthaeltAlle(set, []));
  assert.ok(!core.enthaeltAlle(set, [1, 4]));
});

test('trainingDauer summiert Uebungsdauern ueber alle Teile', () => {
  const training = {
    teile: [
      { uebungen: [{ dauer: '10' }, { dauer: '5' }] },
      { uebungen: [{ dauer: '' }, { dauer: '15' }] },
      { uebungen: [] }
    ]
  };
  assert.strictEqual(core.trainingDauer(training), 30);
  assert.strictEqual(core.trainingDauer({ teile: [] }), 0);
});

test('standardTagFuerTeil ordnet Teilschluessel den SFV-Trainingsteil-Tags zu', () => {
  assert.strictEqual(core.standardTagFuerTeil('auffangen'), 268);
  assert.strictEqual(core.standardTagFuerTeil('einleitung'), 268);
  assert.strictEqual(core.standardTagFuerTeil('aufwaermen'), 268);
  assert.strictEqual(core.standardTagFuerTeil('spielen-lernen'), 269);
  assert.strictEqual(core.standardTagFuerTeil('vielseitigkeit'), 269);
  assert.strictEqual(core.standardTagFuerTeil('spiel'), 269);
  assert.strictEqual(core.standardTagFuerTeil('ausklang'), 270);
  assert.strictEqual(core.standardTagFuerTeil('abschluss'), 270);
});

test('gefilterteIds filtert nach Text, Level und Tags', () => {
  const uebungen = [
    { id: 1, titel: 'Affenball Level 1', beschreibung: 'Schuss', level: [10], tags: [258, 259] },
    { id: 2, titel: 'Passspiel', beschreibung: 'Doppelpass mit Material Huetchen', level: [30, 40], tags: [211] },
    { id: 3, titel: 'Kondition', beschreibung: 'Laufschule', level: [50], tags: [238] }
  ];
  assert.deepStrictEqual(core.gefilterteIds(uebungen, { q: 'huetchen' }), [2]);
  assert.deepStrictEqual(core.gefilterteIds(uebungen, { q: 'AFFEN' }), [1]);
  assert.deepStrictEqual(core.gefilterteIds(uebungen, { level: new Set([50]) }), [3]);
  assert.deepStrictEqual(core.gefilterteIds(uebungen, { tags: new Set([211]) }), [2]);
  assert.deepStrictEqual(core.gefilterteIds(uebungen, { tags: new Set([258, 259]) }), [1]);
  assert.deepStrictEqual(core.gefilterteIds(uebungen, { tags: new Set([259, 211]) }), []);
  assert.deepStrictEqual(core.gefilterteIds(uebungen, {}), [1, 2, 3]);
});

test('html maskiert Text, roh()-Werte bleiben unmaskiert', () => {
  const { html, roh } = core;
  assert.strictEqual(html`<b>${'<i>böse</i>'}</b>`, '<b>&lt;i&gt;böse&lt;/i&gt;</b>');
  assert.strictEqual(html`<b>${roh('<i>okay</i>')}</b>`, '<b><i>okay</i></b>');
  assert.strictEqual(html`x${undefined}y`, 'xy');
  assert.strictEqual(html`<select>${roh('<option value="kifu">KiFu</option>')}</select>`,
    '<select><option value="kifu">KiFu</option></select>');
});

test('Funktionen funktionieren auch destrukturiert (ohne this-Bindung)', () => {
  const { standardTagFuerTeil, gefilterteIds, trainingDauer } = core;
  assert.strictEqual(standardTagFuerTeil('auffangen'), 268);
  assert.strictEqual(standardTagFuerTeil('hauptteil'), 269);
  assert.strictEqual(standardTagFuerTeil('ausklang'), 270);
  assert.deepStrictEqual(
    gefilterteIds([{ id: 1, level: [10], tags: [268], titel: 'x', beschreibung: '' }],
      { tags: new Set([268]) }), [1]);
  assert.strictEqual(trainingDauer({ teile: [{ uebungen: [{ dauer: '10' }] }] }), 10);
});

test('Bedingte HTML-Bloecke im Modal: roh() direkt als Interpolation', () => {
  const { html, roh, esc } = core;
  const u = { dauer: '00:10 - 00:15 Minuten', beschreibung: '1 gegen 1 + 2 Joker', coaching: { Fokus: 'Zweikampf' } };
  const ausgabe = html`
    ${u.dauer ? roh(`<p class="badge">${esc(u.dauer)}</p>`) : ''}
    ${u.beschreibung ? roh(`<h3>Übung</h3><p>${esc(u.beschreibung)}</p>`) : ''}
    ${u.coaching && Object.keys(u.coaching).length
      ? roh(`<h3>Coaching</h3>` + Object.entries(u.coaching).map(([k, v]) => `<p><strong>${esc(k)}:</strong> ${esc(v)}</p>`).join(''))
      : ''}`;
  assert.ok(ausgabe.includes('<p class="badge">00:10 - 00:15 Minuten</p>'));
  assert.ok(ausgabe.includes('<h3>Übung</h3>'));
  assert.ok(ausgabe.includes('<h3>Coaching</h3>'));
  assert.ok(ausgabe.includes('<strong>Fokus:</strong> Zweikampf'));
  assert.ok(!ausgabe.includes('&lt;h3&gt;'), 'HTML darf nicht maskiert erscheinen');
  assert.ok(!ausgabe.includes('[object Object]'), 'roh()-Objekte duerfen nie als String erscheinen');
});

test('Fehlermuster: roh() in verschachteltem Template-Literal erzeugt [object Object]', () => {
  const { html, roh } = core;
  const falsch = html`${true ? `\n  <h3>Coaching</h3>\n  ${roh('<p>x</p>')}` : ''}`;
  assert.ok(falsch.includes('[object Object]'), 'Dokumentiert das Fehlermuster, das der Scanner in app.js verbietet');
});

test('uebungVerschieben: ueber Kapitel verschieben', () => {
  const teile = [
    { key: 'a', uebungen: [{ id: 1 }, { id: 2 }, { id: 3 }] },
    { key: 'b', uebungen: [] },
    { key: 'c', uebungen: [{ id: 4 }] }
  ];
  const neu = core.uebungVerschieben(teile, 0, 1, 1, null);
  assert.deepStrictEqual(neu[1].uebungen, [{ id: 2 }]);
  assert.deepStrictEqual(neu[0].uebungen, [{ id: 1 }, { id: 3 }]);
  assert.deepStrictEqual(teile[0].uebungen, [{ id: 1 }, { id: 2 }, { id: 3 }], 'Eingabe bleibt unveraendert');
});

test('uebungVerschieben: innerhalb eines Kapitels umordnen', () => {
  const teile = [{ uebungen: [{ id: 1 }, { id: 2 }, { id: 3 }] }];
  assert.deepStrictEqual(core.uebungVerschieben(teile, 0, 0, 0, 2)[0].uebungen, [{ id: 2 }, { id: 1 }, { id: 3 }]);
  assert.deepStrictEqual(core.uebungVerschieben(teile, 0, 2, 0, 0)[0].uebungen, [{ id: 3 }, { id: 1 }, { id: 2 }]);
});

test('uebungVerschieben: gleiche Position und ungueltige Ziele sind No-Op', () => {
  const teile = [{ uebungen: [{ id: 1 }] }, { uebungen: [] }];
  assert.strictEqual(core.uebungVerschieben(teile, 0, 0, 0, 0), teile);
  assert.strictEqual(core.uebungVerschieben(teile, 0, 5, 1, null), teile);
  assert.strictEqual(core.uebungVerschieben(teile, 0, 0, 9, null), teile);
  assert.strictEqual(core.uebungVerschieben(null, 0, 0, 1, null), null);
});
