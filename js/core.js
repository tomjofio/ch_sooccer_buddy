/* SoccerBuddy – reine, DOM-freie Logik (unit-getestet). */
'use strict';

const SB_CORE = {
  LEVEL_NAMEN: {
    10: 'Level 1 · Kinderfussball', 20: 'Level 2 · Jugend', 30: 'Level 3 · Jugend',
    40: 'Level 4 · Jugend', 50: 'Level 5 · Erwachsene', 60: 'Level 6 · Erwachsene'
  },
  TEIL_TAG: { einleitung: 268, hauptteil: 269, ausklang: 270 },

  esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  },

  roh(s) {
    return { __roh: true, text: s };
  },

  html(strings, ...values) {
    return strings.reduce((out, s, i) => {
      const v = values[i];
      if (v === undefined) return out + s;
      const t = v && v.__roh ? v.text : SB_CORE.esc(String(v));
      return out + s + t;
    }, '');
  },

  enthaeltAlle(set, iter) {
    for (const x of iter) if (!set.has(x)) return false;
    return true;
  },

  trainingDauer(t) {
    return t.teile.reduce((n, teil) => n + teil.uebungen.reduce((m, u) => m + (+u.dauer || 0), 0), 0);
  },

  standardTagFuerTeil(key) {
    if (/einleitung|aufw|einstieg|auffangen/i.test(key)) return SB_CORE.TEIL_TAG.einleitung;
    if (/ausklang|abschluss/i.test(key)) return SB_CORE.TEIL_TAG.ausklang;
    return SB_CORE.TEIL_TAG.hauptteil;
  },

  uebungVerschieben(teile, vonTi, vonUi, zuTi, einfuegeUi) {
    if (!Array.isArray(teile) || !teile[vonTi] || !teile[zuTi]) return teile;
    if (vonTi === zuTi && einfuegeUi === vonUi) return teile;
    const quelle = teile[vonTi].uebungen;
    if (vonUi < 0 || vonUi >= quelle.length) return teile;
    let zielUi = einfuegeUi;
    if (zielUi === null || zielUi === undefined || zielUi < 0 || zielUi > teile[zuTi].uebungen.length) {
      zielUi = teile[zuTi].uebungen.length;
    }
    if (zuTi === vonTi && zielUi > vonUi) zielUi -= 1;
    if (zuTi === vonTi && zielUi === vonUi) return teile;
    const neu = teile.map((t) => Object.assign({}, t, { uebungen: t.uebungen.slice() }));
    const eintrag = neu[vonTi].uebungen.splice(vonUi, 1)[0];
    neu[zuTi].uebungen.splice(zielUi, 0, eintrag);
    return neu;
  },

  gefilterteIds(uebungen, { q = '', level = new Set(), tags = new Set() } = {}) {
    const query = q.trim().toLowerCase();
    return uebungen.filter((u) => {
      if (level.size && !u.level.some((l) => level.has(l))) return false;
      if (tags.size && !SB_CORE.enthaeltAlle(new Set(u.tags), tags)) return false;
      if (query) {
        const hay = [u.titel, u.beschreibung, u.organisation, (u.badges || []).join(' '),
          Object.values(u.coaching || {}).join(' ')].join(' ').toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    }).map((u) => u.id);
  }
};

if (typeof window !== 'undefined') {
  window.SB_CORE = SB_CORE;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = SB_CORE;
}
