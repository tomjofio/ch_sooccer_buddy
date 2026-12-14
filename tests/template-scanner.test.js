const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

function scanVerstoesse(quelle) {
  const verstoesse = [];
  const stack = [];
  let wort = '';
  let i = 0;
  while (i < quelle.length) {
    const z = quelle[i];
    const vorher = quelle.slice(0, i).replace(/\s+$/, '');
    if (quelle.startsWith('${', i)) {
      if (stack.length && stack[stack.length - 1].art === 'template') {
        stack.push({ art: 'interp', tiefe: 0, rohTiefe: null });
      }
      wort = '';
      i += 2;
      continue;
    }
    if (z === '"' || z === "'") {
      let j = i + 1;
      while (j < quelle.length && quelle[j] !== z) j += quelle[j] === '\\' ? 2 : 1;
      i = j + 1;
      wort = '';
      continue;
    }
    if (z === '/' && quelle[i + 1] === '/') {
      i = quelle.indexOf('\n', i);
      if (i < 0) break;
      continue;
    }
    if (z === '/' && quelle[i + 1] === '*') {
      const ende = quelle.indexOf('*/', i + 2);
      i = ende < 0 ? quelle.length : ende + 2;
      continue;
    }
    if (z === '/' && /[([{,;=:!&|?+%^~<>]$|return$/.test(vorher)) {
      let j = i + 1;
      let klasse = false;
      while (j < quelle.length && quelle[j] !== '/') {
        if (quelle[j] === '\\') j += 1;
        else if (quelle[j] === '[') klasse = true;
        else if (quelle[j] === ']') klasse = false;
        j += 1;
      }
      j += 1;
      while (j < quelle.length && /[gimsuy]/.test(quelle[j])) j += 1;
      i = j;
      wort = '';
      continue;
    }
    if (/[\w$]/.test(z)) { wort += z; i += 1; continue; }
    if (z === '{' || z === '(') {
      const oben = stack[stack.length - 1];
      if (oben && oben.art === 'interp') {
        oben.tiefe += 1;
        if (z === '(' && wort === 'roh') oben.rohTiefe = oben.tiefe;
      }
      wort = '';
      i += 1;
      continue;
    }
    if (z === '}' || z === ')') {
      const oben = stack[stack.length - 1];
      if (oben && oben.art === 'interp') {
        if (z === ')') {
          if (oben.rohTiefe === oben.tiefe) oben.rohTiefe = null;
          oben.tiefe -= 1;
        } else if (oben.tiefe > 0) {
          oben.tiefe -= 1;
        } else {
          stack.pop();
        }
      }
      wort = '';
      i += 1;
      continue;
    }
    if (z === '`') {
      if (stack.length && stack[stack.length - 1].art === 'template') {
        stack.pop();
      } else {
        const zeile = quelle.slice(0, i).split('\n').length;
        const roh = /roh\s*\(\s*$/.test(vorher) ||
          (stack.length && stack[stack.length - 1].art === 'interp' &&
            stack[stack.length - 1].rohTiefe !== null);
        const tagged = wort === 'html';
        const elternteil = [...stack].reverse().find((f) => f.art === 'template');
        if (!roh && elternteil && elternteil.tagged) {
          const inhalt = quelle.slice(i + 1, i + 80);
          if (/^\s*</.test(inhalt)) {
            verstoesse.push({ zeile, inhalt: inhalt.replace(/\s+/g, ' ').trim().slice(0, 40) });
          }
        }
        stack.push({ art: 'template', roh, tagged, zeile });
      }
      wort = '';
      i += 1;
      continue;
    }
    if (!/\s/.test(z)) wort = '';
    i += 1;
  }
  return verstoesse;
}

test('app.js: direkte HTML-Templates in html`` muessen roh() sein', () => {
  const quelle = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
  const verstoesse = scanVerstoesse(quelle);
  assert.deepStrictEqual(verstoesse, [],
    'Bedingte HTML-Bloecke direkt in html`` muessen mit roh(...) interpoliert werden, sonst erscheint Code als Text / [object Object]');
});

test('Scanner erkennt das Fehlermuster', () => {
  assert.deepStrictEqual(scanVerstoesse('modal(html`${u.dauer ? `<p>x</p>` : ""}`)'),
    [{ zeile: 1, inhalt: '<p>x</p>` : ""}`)' }]);
  assert.deepStrictEqual(scanVerstoesse('modal(html`${u.dauer ? roh(`<p>x</p>`) : ""}`)'), []);
  assert.deepStrictEqual(scanVerstoesse('modal(html`${roh(list.map((x) => `<p>${x}</p>`).join(""))}`)'), []);
  assert.deepStrictEqual(scanVerstoesse("modal(html`${u.c ? `\n  <h3>C</h3>\n  ${roh('<p>x</p>')}` : ''}`)"),
    [{ zeile: 1, inhalt: '<h3>C</h3> ${roh(\'<p>x</p>\')}` : \'\'}`)' }]);
  assert.deepStrictEqual(scanVerstoesse('el.innerHTML = `<div>${list.map((x) => `<p>${x}</p>`).join("")}</div>`;'), []);
  assert.deepStrictEqual(scanVerstoesse("modal(html`${roh(`<p>${esc('a{b}c')}</p>`)}`)"), []);
  assert.deepStrictEqual(scanVerstoesse("modal(html`${roh(`<p>${esc('nicht roh: ` + 1)}</p>`)}`)"), []);
});
