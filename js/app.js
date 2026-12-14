/* SoccerBuddy – Fussballtraining planen (Vanilla JS, offlinefähig). */
'use strict';

const S = {
  view: 'teams',
  trainingId: null,
  teamId: null,
  jahrTeamId: null,
  filter: { q: '', level: new Set(), tags: new Set() },
  lib: null,
  tags: null,
  schemas: null,
  kickstart: null,
  kickstartSchemas: null
};

const esc = SB_CORE.esc;
const roh = SB_CORE.roh;
const html = SB_CORE.html.bind(SB_CORE);
const enthaeltAlle = SB_CORE.enthaeltAlle;
const trainingDauer = SB_CORE.trainingDauer;
const standardTagFuerTeil = SB_CORE.standardTagFuerTeil;
const LEVEL_NAMEN = SB_CORE.LEVEL_NAMEN;

/* ---------- Daten ---------- */

function teams() { return SB.store.read('teams', []); }
function trainings() { return SB.store.read('trainings', []); }
function eigene() { return SB.store.read('eigene_uebungen', []); }
function merkliste() { return SB.store.read('merkliste', []); }
function jahresplan() { return SB.store.read('jahresplan', []); }
function settings() { return SB.store.read('settings', { verein: '', links: [] }); }

function saveTeams(t) { SB.store.write('teams', t); }
function saveTrainings(t) { SB.store.write('trainings', t); }
function saveEigene(t) { SB.store.write('eigene_uebungen', t); }
function saveMerkliste(t) { SB.store.write('merkliste', t); }
function saveJahresplan(t) { SB.store.write('jahresplan', t); }
function saveSettings(t) { SB.store.write('settings', t); }

function aktuellesTeam() { return teams().find((t) => t.id === S.teamId) || null; }

async function ladeBasisdaten() {
  const [ueb, tags, schemas, kick, kschemas] = await Promise.all([
    fetch('data/sfv_uebungen.json').then((r) => r.json()),
    fetch('data/sfv_tags.json').then((r) => r.json()),
    fetch('data/schemas.json').then((r) => r.json()),
    fetch('data/kickstart_einheiten.json').then((r) => r.json()),
    fetch('data/schemas_kickstart.json').then((r) => r.json())
  ]);
  S.lib = ueb;
  S.tags = tags;
  S.schemas = schemas;
  S.kickstart = kick;
  S.kickstartSchemas = kschemas;
}

function alleUebungen() { return S.lib.concat(eigene().map((u) => Object.assign({}, u, { eigen: true, id: 'e' + u.id }))); }

function uebungNachId(id) {
  const l = S.lib.find((u) => String(u.id) === String(id));
  if (l) return l;
  const e = eigene().find((u) => 'e' + u.id === String(id));
  return e ? Object.assign({}, e, { eigen: true, id: 'e' + e.id }) : null;
}

function tagLabel(id) { return (S.tags[id] || {}).label || String(id); }
function tagGroup(id) { return (S.tags[id] || {}).group || ''; }

/* ---------- UI-Helfer ---------- */

const $app = () => document.getElementById('app');

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.add('hidden'), 2600);
}

function modal(inhalt) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `<div class="modal">${inhalt}</div>`;
  root.classList.remove('hidden');
  root.onclick = (e) => { if (e.target === root) schliessen(); };
}

function schliessen() {
  const root = document.getElementById('modal-root');
  root.classList.add('hidden');
  root.innerHTML = '';
}

function augehend(url) {
  return url.startsWith('http') ? url : 'https://www.clubcorner.ch' + url;
}

/* ---------- Views ---------- */

function render() {
  document.querySelectorAll('#main-nav button').forEach((b) =>
    b.classList.toggle('active', b.dataset.view === S.view));
  window.scrollTo(0, 0);
  if (S.view === 'teams') viewTeams();
  else if (S.view === 'bibliothek') viewBibliothek();
  else if (S.view === 'trainings') S.trainingId ? viewTraining() : viewTrainings();
  else if (S.view === 'einstellungen') viewEinstellungen();
}

/* ----- Teams & Jahresplanung ----- */

function heutigesDatum() {
  return new Date().toISOString().slice(0, 10);
}

function phasenFuer(teamId) {
  return jahresplan().filter((p) => p.teamId === teamId)
    .sort((a, b) => (a.von || '').localeCompare(b.von || ''));
}

function planPhaseStatus(teamId) {
  const heute = heutigesDatum();
  const plan = phasenFuer(teamId);
  const aktuell = plan.find((p) => p.von && p.bis && p.von <= heute && p.bis >= heute);
  if (aktuell) return { typ: 'aktuell', phase: aktuell };
  const naechste = plan.find((p) => p.von && p.von > heute);
  return naechste ? { typ: 'naechste', phase: naechste } : null;
}

function phaseBadge(teamId) {
  const st = planPhaseStatus(teamId);
  if (!st) return '';
  if (st.typ === 'aktuell') {
    return `<span class="badge phase-aktiv">▸ ${esc(st.phase.phase)}${st.phase.bis ? ' (bis ' + esc(st.phase.bis) + ')' : ''}</span>`;
  }
  return `<span class="badge">Nächste Phase: ${esc(st.phase.phase)} (ab ${esc(st.phase.von)})</span>`;
}

function viewTeams() {
  const ts = teams();
  $app().innerHTML = `
    <h2>Teams & Jahresplanung</h2>
    <div class="zeile"><button id="team-neu">+ Team anlegen</button></div>
    ${ts.length ? '' : '<p class="leer">Noch kein Team. Lege dein erstes Team an – danach kannst du Trainings nach Schema planen und den Jahresplan führen.</p>'}
    ${ts.map((t) => `
      <div class="karte">
        <div class="zeile">
          <strong class="grow">${esc(t.name)}</strong>
          <span class="badge">${esc(t.stufe || '')}</span>
          <span class="badge">${esc((S.schemas[t.schema] || {}).name || t.schema)}</span>
        </div>
        ${phaseBadge(t.id) ? `<div class="mt">${phaseBadge(t.id)}</div>` : ''}
        ${t.notizen ? `<p class="muted klein mt">${esc(t.notizen)}</p>` : ''}
        ${t.links && t.links.length ? `<p class="klein mt">${t.links.map((l) =>
          `<a href="${esc(augehend(l.url))}" target="_blank" rel="noopener">${esc(l.label || l.url)}</a>`).join(' · ')}</p>` : ''}
        <div class="zeile mt">
          <button class="mini sekundaer" data-team-training="${t.id}">Trainings</button>
          <button class="mini sekundaer" data-team-plan="${t.id}">Jahresplan</button>
          <button class="mini sekundaer" data-team-edit="${t.id}">Bearbeiten</button>
          <button class="mini gefahr rechts" data-team-del="${t.id}">Löschen</button>
        </div>
        <div id="plan-${t.id}" class="hidden">
          <h3 class="mt">Jahresplan</h3>
          <div id="plan-liste-${t.id}"></div>
          <button class="mini sekundaer" data-plan-neu="${t.id}">+ Phase hinzufügen</button>
        </div>
      </div>`).join('')}`;
  document.getElementById('team-neu').onclick = () => teamModal();
  $app().querySelectorAll('[data-team-edit]').forEach((b) => b.onclick = () => teamModal(teams().find((t) => t.id === b.dataset.teamEdit)));
  $app().querySelectorAll('[data-team-del]').forEach((b) => b.onclick = () => {
    if (!confirm('Team inkl. Trainings und Jahresplan löschen?')) return;
    const id = b.dataset.teamDel;
    saveTeams(teams().filter((t) => t.id !== id));
    saveTrainings(trainings().filter((tr) => tr.teamId !== id));
    saveJahresplan(jahresplan().filter((p) => p.teamId !== id));
    if (S.teamId === id) S.teamId = null;
    render();
    toast('Team gelöscht');
  });
  $app().querySelectorAll('[data-team-training]').forEach((b) => b.onclick = () => {
    S.teamId = b.dataset.teamTraining;
    S.trainingId = null;
    S.view = 'trainings';
    render();
  });
  $app().querySelectorAll('[data-team-plan]').forEach((b) => b.onclick = () => {
    const box = document.getElementById('plan-' + b.dataset.teamPlan);
    box.classList.toggle('hidden');
    if (!box.classList.contains('hidden')) renderPlanListe(b.dataset.teamPlan);
  });
  $app().querySelectorAll('[data-plan-neu]').forEach((b) => b.onclick = () => phaseModal(null, b.dataset.planNeu));
}

function renderPlanListe(teamId) {
  const box = document.getElementById('plan-liste-' + teamId);
  if (!box) return;
  const heute = heutigesDatum();
  const plan = phasenFuer(teamId);
  box.innerHTML = plan.length ? plan.map((p) => {
    const status = p.von && p.bis && p.von <= heute && p.bis >= heute
      ? ' <span class="badge phase-aktiv">aktuell</span>'
      : (p.von && p.von > heute ? ' <span class="badge">geplant</span>' : ' <span class="badge">beendet</span>');
    return `<div class="karte">
      <div class="zeile"><strong class="grow">${esc(p.phase)}</strong>${status}
        <span class="badge">${esc(p.von || '?')} – ${esc(p.bis || '?')}</span></div>
      ${p.ziel ? `<p><strong>Ziel:</strong> ${esc(p.ziel)}</p>` : ''}
      ${p.schwerpunkte ? `<p class="klein muted">${esc(p.schwerpunkte)}</p>` : ''}
      <div class="zeile">
        <button class="mini sekundaer" data-ph-edit="${p.id}" data-team="${teamId}">Bearbeiten</button>
        <button class="mini gefahr rechts" data-ph-del="${p.id}">Löschen</button>
      </div>
    </div>`;
  }).join('') : '<p class="muted klein">Noch keine Phasen. Plane z.B.: Vorbereitung, Herbstmeisterschaft, Winterpause, Frühjahr, Cup, Saisonende.</p>';
  box.querySelectorAll('[data-ph-edit]').forEach((b) => b.onclick = () =>
    phaseModal(jahresplan().find((p) => p.id === b.dataset.phEdit), b.dataset.team));
  box.querySelectorAll('[data-ph-del]').forEach((b) => b.onclick = () => {
    saveJahresplan(jahresplan().filter((p) => p.id !== b.dataset.phDel));
    renderPlanListe(teamId);
    render();
  });
}

function teamModal(team) {
  const sc = S.schemas;
  modal(html`
    <div class="kopf"><h3>${team ? 'Team bearbeiten' : 'Neues Team'}</h3>
      <button class="mini sekundaer rechts kein-druck" id="m-zu">Schliessen</button></div>
    <label class="feld"><span>Name</span>
      <input type="text" id="t-name" value="${team ? esc(team.name) : ''}" placeholder="z.B. U11 / FF-9"></label>
    <label class="feld"><span>Stufe / Kategorie</span>
      <input type="text" id="t-stufe" value="${team ? esc(team.stufe || '') : ''}" placeholder="z.B. F-Junioren oder 4. Liga"></label>
    <label class="feld"><span>Trainingsschema</span>
      <select id="t-schema">${roh(Object.entries(sc).map(([k, v]) =>
        `<option value="${k}" ${team && team.schema === k ? 'selected' : ''}>${esc(v.name)}</option>`).join(''))}</select></label>
    <label class="feld"><span>Notizen</span>
      <textarea id="t-notiz" placeholder="Trainingszeit, Platz, …">${team ? esc(team.notizen || '') : ''}</textarea></label>
    <h3>Externe Links</h3>
    <div id="t-links">
      ${roh((team && team.links ? team.links : []).map((l) => `
        <div class="zeile" style="margin:4px 0">
          <input type="text" class="l-label" style="flex:0 0 38%" value="${esc(l.label || '')}" placeholder="Bezeichnung">
          <input type="url" class="l-url" value="${esc(l.url)}" placeholder="https://…">
        </div>`).join(''))}
    </div>
    <button class="mini sekundaer" id="t-link-neu">+ Link</button>
    <div class="zeile mt"><button id="t-save" class="grow">Speichern</button></div>`);
  document.getElementById('m-zu').onclick = schliessen;
  document.getElementById('t-link-neu').onclick = () => {
    const box = document.getElementById('t-links');
    box.insertAdjacentHTML('beforeend', `<div class="zeile" style="margin:4px 0">
      <input type="text" class="l-label" style="flex:0 0 38%" placeholder="Bezeichnung">
      <input type="url" class="l-url" placeholder="https://…"></div>`);
  };
  document.getElementById('t-save').onclick = () => {
    const name = document.getElementById('t-name').value.trim();
    if (!name) { toast('Bitte Namen eingeben'); return; }
    const links = [...document.querySelectorAll('#t-links .zeile')]
      .map((z) => ({ label: z.querySelector('.l-label').value.trim(), url: z.querySelector('.l-url').value.trim() }))
      .filter((l) => l.url);
    const data = {
      id: team ? team.id : SB.store.uid(),
      name,
      stufe: document.getElementById('t-stufe').value.trim(),
      schema: document.getElementById('t-schema').value,
      notizen: document.getElementById('t-notiz').value.trim(),
      links
    };
    const ts = teams();
    const i = ts.findIndex((t) => t.id === data.id);
    if (i >= 0) ts[i] = data; else ts.push(data);
    saveTeams(ts);
    S.teamId = data.id;
    schliessen();
    render();
    toast('Team gespeichert');
  };
}

/* ----- Bibliothek ----- */

function viewBibliothek() {
  const f = S.filter;
  const gruppen = ['Master SFV', 'Spielphase / Taktik', 'Kinderfussball', 'KiFu-Kategorie', 'Trainingsteil', 'Typ', 'Form', 'Intensität', 'Untergrund', 'Feldgrösse'];
  $app().innerHTML = `
    <h2>Übungsbibliothek <span class="muted klein">(SFV + eigene)</span></h2>
    <input type="text" id="suche" placeholder="Suchen: Titel, Inhalt, Material …" value="${esc(f.q)}">
    <div class="chips" id="level-chips">${[10, 20, 30, 40, 50, 60].map((l) =>
      `<button class="chip ${f.level.has(l) ? 'aktiv' : ''}" data-level="${l}">${esc(LEVEL_NAMEN[l])}</button>`).join('')}</div>
    <div id="tag-chips">
      ${gruppen.map((g, gi) => {
        const tags = Object.entries(S.tags).filter(([, t]) => t.group === g);
        if (!tags.length) return '';
        const aktiv = tags.filter(([id]) => f.tags.has(+id)).length;
        const offen = aktiv > 0 ? '' : ' hidden';
        return `<div class="gruppe-box">
          <button class="gruppe-kopf" data-gruppe="${esc(g)}">
            <span class="grow">${esc(g)}${aktiv ? ` <span class="badge">${aktiv}</span>` : ''}</span>
            <span class="pfeil${offen ? '' : ' offen'}">›</span>
          </button>
          <div class="chips gruppe-inhalt${offen}">${tags.map(([id, t]) =>
            `<button class="chip ${f.tags.has(+id) ? 'aktiv' : ''}" data-tag="${id}">${esc(t.label)}</button>`).join('')}</div>
        </div>`;
      }).join('')}
    </div>
    <div class="zeile"><span class="muted klein" id="treffer"></span>
      <button class="mini sekundaer rechts" id="filter-reset">Filter zurücksetzen</button></div>
    ${pickerBanner()}
    <div class="karte" id="liste"></div>`;
  const abbrechen = document.getElementById('picker-abbrechen');
  if (abbrechen) abbrechen.onclick = () => { S._picker = null; viewBibliothek(); };
  $app().querySelectorAll('.gruppe-kopf').forEach((b) => b.onclick = () => {
    const inhalt = b.parentElement.querySelector('.gruppe-inhalt');
    inhalt.classList.toggle('hidden');
    b.querySelector('.pfeil').classList.toggle('offen');
  });
  document.getElementById('suche').oninput = (e) => { f.q = e.target.value; trefferListe(); };
  document.getElementById('filter-reset').onclick = () => {
    f.q = ''; f.level.clear(); f.tags.clear();
    document.getElementById('suche').value = '';
    viewBibliothek();
  };
  $app().querySelectorAll('[data-level]').forEach((b) => b.onclick = () => {
    const l = +b.dataset.level;
    f.level.has(l) ? f.level.delete(l) : f.level.add(l);
    b.classList.toggle('aktiv');
    trefferListe();
  });
  $app().querySelectorAll('[data-tag]').forEach((b) => b.onclick = () => {
    const t = +b.dataset.tag;
    f.tags.has(t) ? f.tags.delete(t) : f.tags.add(t);
    b.classList.toggle('aktiv');
    trefferListe();
  });
  trefferListe();
}

function gefilterteUebungen() {
  const f = S.filter;
  const q = f.q.trim().toLowerCase();
  return alleUebungen().filter((u) => {
    if (f.level.size && !u.level.some((l) => f.level.has(l))) return false;
    if (f.tags.size && !enthaeltAlle(new Set(u.tags), f.tags)) return false;
    if (q) {
      const hay = [u.titel, u.beschreibung, u.organisation, (u.badges || []).join(' '),
        Object.values(u.coaching || {}).join(' ')].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function trefferListe() {
  const liste = document.getElementById('liste');
  if (!liste) return;
  const treffer = gefilterteUebungen();
  document.getElementById('treffer').textContent = `${treffer.length} Übungen`;
  liste.innerHTML = treffer.slice(0, 80).map((u) => `
    <div class="uebung-item">
      <div class="zeile">
        <h3 class="grow" data-det="${u.id}" style="cursor:pointer">${esc(u.titel || 'Ohne Titel')}${u.eigen ? ' <span class="badge">Eigene</span>' : ''}</h3>
        <span class="badge">${esc(u.dauer || '')}</span>
      </div>
      <p class="muted klein" style="margin:2px 0">${esc((u.beschreibung || '').slice(0, 140))}${(u.beschreibung || '').length > 140 ? '…' : ''}</p>
      ${(u.level || []).length ? `<span class="badge level">${esc(LEVEL_NAMEN[u.level[0]])}${u.level.length > 1 ? ' +' + (u.level.length - 1) : ''}</span>` : ''}
      ${(u.badges || []).slice(0, 5).map((b) => `<span class="badge">${esc(b)}</span>`).join('')}
    </div>`).join('') + (treffer.length > 80 ? `<p class="muted klein">… ${treffer.length - 80} weitere – verfeinere die Suche.</p>` : '');
  liste.querySelectorAll('[data-det]').forEach((el) => el.onclick = () => uebungModal(uebungNachId(el.dataset.det)));
}

function uebungModal(u) {
  if (!u) return;
  const trs = trainings();
  modal(html`
    <div class="kopf"><h3>${esc(u.titel || 'Übung')}</h3>
      <button class="mini sekundaer rechts kein-druck" id="m-zu">Schliessen</button></div>
    ${u.dauer ? roh(`<p class="badge">${esc(u.dauer)}</p>`) : ''}
    ${roh((u.level || []).map((l) => `<span class="badge level">${esc(LEVEL_NAMEN[l])}</span>`).join(''))}
    ${roh((u.badges || []).map((b) => `<span class="badge">${esc(b)}</span>`).join(''))}
    ${u.beschreibung ? roh(`<h3>Übung</h3><p>${esc(u.beschreibung)}</p>`) : ''}
    ${u.organisation ? roh(`<h3>Organisation</h3><p>${esc(u.organisation)}</p>`) : ''}
    ${u.coaching && Object.keys(u.coaching).length ? roh(`<h3>Coaching</h3>` + Object.entries(u.coaching).map(([k, v]) => `<p><strong>${esc(k)}:</strong> ${esc(v)}</p>`).join('')) : ''}
    ${(u.bild || u.video || u.link) ? roh(`<div class="kein-druck mt">
      ${u.bild ? `<div class="media-box">
        <img class="sfv-bild" data-bild-key="${esc(u.bild)}" src="${esc(augehend(u.bild))}" alt="Übungsskizze">
        <p class="media-fallback hidden muted klein">Die Skizze ist login-geschützt und lässt sich hier nicht direkt anzeigen.
        Importiere die Skizzen unter «Mehr», oder öffne den Link unten – danach bleibt Safari angemeldet.</p>
      </div>` : ''}
      <div class="zeile mt">
        ${u.bild ? `<a class="btn sekundaer" style="display:inline-block;text-decoration:none" target="_blank" rel="noopener"
           href="${esc(augehend(u.bild))}">Skizze auf clubcorner.ch</a>` : ''}
        ${u.video ? `<a class="btn sekundaer" style="display:inline-block;text-decoration:none" target="_blank" rel="noopener"
           href="${esc(augehend(u.video))}">Video auf clubcorner.ch</a>` : ''}
        ${u.link ? `<a class="btn sekundaer" style="display:inline-block;text-decoration:none" target="_blank" rel="noopener"
           href="${esc(augehend(u.link))}">Link öffnen</a>` : ''}
      </div>
      ${(u.bild || u.video) ? '<p class="muted klein">Die SFV-Medien sind login-geschützt – einmalig auf clubcorner.ch anmelden; Safari bleibt danach angemeldet.</p>' : ''}</div>`) : ''}
    <h3>Zu Training hinzufügen</h3>
    ${trs.length ? roh(`<select id="u-ziel">${trs.map((t) => {
      const team = teams().find((x) => x.id === t.teamId);
      return `<option value="${t.id}">${esc((team ? team.name + ' · ' : '') + (t.titel || '') + ' ' + (t.datum || ''))}</option>`;
    }).join('')}</select>
    <div class="zeile mt kein-druck">
      <button id="u-hinzu">Hinzufügen</button>
      <button class="sekundaer" id="u-merk">Merkliste</button>
    </div>`) : roh('<p class="muted klein">Lege zuerst ein Training an.</p>')}`);
  document.getElementById('m-zu').onclick = schliessen;
  const bild = document.querySelector('#modal-root img.sfv-bild');
  if (bild) bild.onerror = () => {
    const box = bild.closest('.media-box');
    box.querySelector('.media-fallback').classList.remove('hidden');
    bild.remove();
  };
  if (bild) SB.medien.laden(bild.dataset.bildKey).then((blob) => {
    if (blob && bild.isConnected) {
      bild.src = URL.createObjectURL(blob);
      const hinweis = bild.closest('.media-box').querySelector('.media-fallback');
      if (hinweis) hinweis.classList.add('hidden');
    }
  });
  const hinzu = document.getElementById('u-hinzu');
  if (hinzu) hinzu.onclick = () => {
    const id = document.getElementById('u-ziel').value;
    trainingUebungHinzu(id, u.id);
    schliessen();
    toast('Zum Training hinzugefügt');
  };
  const merk = document.getElementById('u-merk');
  if (merk) merk.onclick = () => {
    const m = merkliste();
    if (!m.includes(u.id)) m.push(u.id);
    saveMerkliste(m);
    toast('Auf Merkliste');
  };
}

/* ----- Trainings ----- */

function viewTrainings() {
  const ts = teams();
  if (!ts.length) {
    $app().innerHTML = '<h2>Training</h2><p class="leer">Lege zuerst ein Team an.</p>';
    return;
  }
  if (!S.teamId) S.teamId = ts[0].id;
  const liste = trainings().filter((t) => t.teamId === S.teamId)
    .sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
  const team = aktuellesTeam();
  $app().innerHTML = `
    <h2>Trainings <span class="muted klein">${esc(team.name)}</span></h2>
    <div class="zeile">
      <select id="team-wahl" style="flex:1">${ts.map((t) =>
        `<option value="${t.id}" ${t.id === S.teamId ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
    </div>
    <div class="zeile mt">
      <button id="tr-neu">+ Neues Training</button>
      <button class="sekundaer" id="tr-kick">Kickstart-Vorlage</button>
    </div>
    ${liste.length ? liste.map((t) => `
      <div class="karte">
        <div class="zeile">
          <strong class="grow" style="cursor:pointer" data-tr="${t.id}">${esc(t.titel || 'Training')}</strong>
          <span class="badge">${esc(t.datum || 'ohne Datum')}</span>
          <span class="badge">${esc(trainingDauer(t))}′</span>
        </div>
        <p class="muted klein">${esc((S.schemas[t.schema] || {}).name || '')} · ${t.teile.reduce((n, x) => n + x.uebungen.length, 0)} Übungen</p>
        <div class="zeile">
          <button class="mini sekundaer" data-tr="${t.id}">Öffnen</button>
          <button class="mini gefahr rechts" data-tr-del="${t.id}">Löschen</button>
        </div>
      </div>`).join('') : '<p class="leer">Noch keine Trainings.</p>'}`;
  document.getElementById('team-wahl').onchange = (e) => { S.teamId = e.target.value; render(); };
  document.getElementById('tr-neu').onclick = () => trainingModal();
  document.getElementById('tr-kick').onclick = kickstartModal;
  $app().querySelectorAll('[data-tr]').forEach((el) => el.onclick = () => {
    S.trainingId = el.dataset.tr;
    render();
  });
  $app().querySelectorAll('[data-tr-del]').forEach((el) => el.onclick = () => {
    if (!confirm('Training löschen?')) return;
    saveTrainings(trainings().filter((t) => t.id !== el.dataset.trDel));
    render();
    toast('Training gelöscht');
  });
}

function trainingModal(training) {
  const team = aktuellesTeam();
  const sc = S.schemas;
  modal(html`
    <div class="kopf"><h3>Neues Training</h3>
      <button class="mini sekundaer rechts" id="m-zu">Schliessen</button></div>
    <label class="feld"><span>Team</span>
      <select id="tr-team">${roh(teams().map((t) =>
        `<option value="${t.id}" ${t.id === (team && team.id) ? 'selected' : ''}>${esc(t.name)}</option>`).join(''))}</select></label>
    <label class="feld"><span>Datum</span>
      <input type="date" id="tr-datum" value="${new Date().toISOString().slice(0, 10)}"></label>
    <label class="feld"><span>Titel / Schwerpunkt</span>
      <input type="text" id="tr-titel" placeholder="z.B. Passspiel"></label>
    <label class="feld"><span>Trainingsschema</span>
      <select id="tr-schema">${roh(Object.entries(sc).map(([k, v]) =>
        `<option value="${k}" ${team && team.schema === k ? 'selected' : ''}>${esc(v.name)}</option>`).join(''))}</select></label>
    <div class="zeile mt"><button id="tr-save" class="grow">Anlegen</button></div>`);
  document.getElementById('m-zu').onclick = schliessen;
  document.getElementById('tr-save').onclick = () => {
    const schemaKey = document.getElementById('tr-schema').value;
    const t = {
      id: SB.store.uid(),
      teamId: document.getElementById('tr-team').value,
      datum: document.getElementById('tr-datum').value,
      titel: document.getElementById('tr-titel').value.trim(),
      schema: schemaKey,
      teile: (S.schemas[schemaKey].teile || []).map((x) => (
        { key: x.key, name: x.name, dauer: x.dauer, notiz: '', uebungen: [] }))
    };
    const all = trainings();
    all.push(t);
    saveTrainings(all);
    S.teamId = t.teamId;
    S.trainingId = t.id;
    schliessen();
    render();
    toast('Training angelegt');
  };
}

function viewTraining() {
  const t = trainings().find((x) => x.id === S.trainingId);
  if (!t) { S.trainingId = null; viewTrainings(); return; }
  const team = teams().find((x) => x.id === t.teamId) || {};
  const schema = S.schemas[t.schema] || { teile: [] };
  const dauerSchema = schema.teile || [];
  $app().innerHTML = `
    <div class="zeile">
      <button class="mini sekundaer" id="zueck">‹ Trainings</button>
      <button class="mini sekundaer rechts kein-druck" id="tr-pdf">PDF / Drucken</button>
    </div>
    <h2>${esc(t.titel || 'Training')} <span class="muted klein">${esc(team.name || '')}</span></h2>
    <p class="muted">${esc(t.datum || 'ohne Datum')} · ${esc((S.schemas[t.schema] || {}).name || '')} · Total <strong>${trainingDauer(t)}′</strong></p>
    ${t.quelle ? `<p class="muted klein">Vorlage: ${esc(t.quelle)}</p>` : ''}
    ${t.teile.map((teil, ti) => `
      <div class="teil">
        <div class="zeile">
          <h4 class="grow">${esc(teil.name)}</h4>
          <span class="badge">${esc(teil.dauer || '')}</span>
          <span class="badge">${teil.uebungen.reduce((n, u) => n + (+u.dauer || 0), 0)}′</span>
        </div>
        <p class="muted klein">${esc((dauerSchema.find((x) => x.key === teil.key) || {}).beschreibung || '')}</p>
        <textarea id="notiz-${ti}" placeholder="Notizen zum Teil …">${esc(teil.notiz || '')}</textarea>
        <div class="mt">
          ${teil.uebungen.map((u, ui) => {
            const ueb = u.ref === 'custom' ? u.uebung : uebungNachId(u.uebungId);
            return `<div class="listen-eintrag">
              <button class="griff kein-druck" data-griff="${ti}-${ui}" aria-label="Übung verschieben">⠿</button>
              ${ueb && ueb.bild ? `<img class="thumb" data-bild-key="${esc(ueb.bild)}" src="${esc(augehend(ueb.bild))}" alt="" loading="lazy">` : ''}
              <div class="grow">
                <strong>${esc(ueb ? (ueb.titel || 'Übung') : 'Übung (entfernt)')}</strong>
                <span class="badge">${u.dauer ? esc(u.dauer) + '′' : ''}</span>
                ${ueb && ueb.beschreibung ? `<p class="klein muted" style="margin:2px 0">${esc(ueb.beschreibung)}</p>` : ''}
                ${ueb && ueb.organisation ? `<p class="klein">${esc(ueb.organisation)}</p>` : ''}
              </div>
              <div class="kein-druck" style="display:flex;flex-direction:column;gap:4px">
                <button class="mini sekundaer" data-up="${ti}-${ui}">↑</button>
                <button class="mini sekundaer" data-down="${ti}-${ui}">↓</button>
                <button class="mini gefahr" data-rem="${ti}-${ui}">✕</button>
              </div>
            </div>`;
          }).join('')}
        </div>
        <button class="mini sekundaer mt kein-druck" data-add="${ti}">+ Übung hinzufügen</button>
      </div>`).join('')}
    <div class="zeile kein-druck">
      <button class="sekundaer" id="tr-teilen">Teilen / Export</button>
      <button class="sekundaer" id="tr-edit">Bearbeiten</button>
      <button class="gefahr" id="tr-loeschen">Löschen</button>
    </div>`;
  document.getElementById('zueck').onclick = () => { S.trainingId = null; render(); };
  document.getElementById('tr-pdf').onclick = () => window.print();
  document.getElementById('tr-teilen').onclick = () => trainingTeilen(t);
  document.getElementById('tr-edit').onclick = () => {
    modal(html`
      <div class="kopf"><h3>Training bearbeiten</h3>
        <button class="mini sekundaer rechts" id="m-zu">Schliessen</button></div>
      <label class="feld"><span>Datum</span><input type="date" id="e-datum" value="${esc(t.datum || '')}"></label>
      <label class="feld"><span>Titel</span><input type="text" id="e-titel" value="${esc(t.titel || '')}"></label>
      <label class="feld"><span>Quelle / Vorlage</span><input type="text" id="e-quelle" value="${esc(t.quelle || '')}"></label>
      <div class="zeile"><button id="e-save" class="grow">Speichern</button></div>`);
    document.getElementById('m-zu').onclick = schliessen;
    document.getElementById('e-save').onclick = () => {
      t.datum = document.getElementById('e-datum').value;
      t.titel = document.getElementById('e-titel').value.trim();
      t.quelle = document.getElementById('e-quelle').value.trim();
      saveTrainings(trainings());
      schliessen();
      render();
    };
  };
  document.getElementById('tr-loeschen').onclick = () => {
    if (!confirm('Training löschen?')) return;
    saveTrainings(trainings().filter((x) => x.id !== t.id));
    S.trainingId = null;
    render();
  };
  const alle = trainings();
  const idx = alle.findIndex((x) => x.id === t.id);
  t.teile.forEach((teil, ti) => {
    document.getElementById('notiz-' + ti).onchange = (e) => { teil.notiz = e.target.value; alle[idx] = t; saveTrainings(alle); };
  });
  $app().querySelectorAll('[data-add]').forEach((b) => b.onclick = () => uebungWaehlen(t, +b.dataset.add));
  $app().querySelectorAll('[data-rem]').forEach((b) => b.onclick = () => {
    const [ti, ui] = b.dataset.rem.split('-').map(Number);
    t.teile[ti].uebungen.splice(ui, 1);
    alle[idx] = t;
    saveTrainings(alle);
    render();
  });
  $app().querySelectorAll('[data-up]').forEach((b) => b.onclick = () => bewegen(t, b.dataset.up, -1));
  $app().querySelectorAll('[data-down]').forEach((b) => b.onclick = () => bewegen(t, b.dataset.down, 1));
  dndAktivieren(t);
  $app().querySelectorAll('img.thumb').forEach((img) => {
    img.onerror = () => img.remove();
    SB.medien.laden(img.dataset.bildKey).then((blob) => {
      if (blob && img.isConnected) img.src = URL.createObjectURL(blob);
    });
  });
}

function dndAktivieren(t) {
  const teile = [...$app().querySelectorAll('.teil')];
  function ablage(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el) return null;
    const teilEl = el.closest('.teil');
    if (!teilEl) return null;
    const zti = teile.indexOf(teilEl);
    if (zti < 0) return null;
    const reihe = el.closest('.listen-eintrag');
    if (!reihe || reihe.classList.contains('drag-quelle')) return { zti, zui: null };
    const reihen = [...teilEl.querySelectorAll('.listen-eintrag:not(.drag-quelle)')];
    const r = reihe.getBoundingClientRect();
    const nach = y > r.top + r.height / 2;
    return { zti, zui: reihen.indexOf(reihe) + (nach ? 1 : 0) };
  }
  let zustand = null;
  function aufraeumen() {
    if (!zustand) return;
    zustand.geist.remove();
    zustand.quelle.classList.remove('drag-quelle');
    teile.forEach((el) => el.classList.remove('drag-ziel'));
    zustand = null;
  }
  $app().querySelectorAll('[data-griff]').forEach((g) => {
    g.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const [ti, ui] = g.dataset.griff.split('-').map(Number);
      const quelle = g.closest('.listen-eintrag');
      const r = quelle.getBoundingClientRect();
      const geist = quelle.cloneNode(true);
      geist.classList.add('ghost');
      geist.style.width = r.width + 'px';
      geist.style.left = r.left + 'px';
      geist.style.top = r.top + 'px';
      document.body.appendChild(geist);
      quelle.classList.add('drag-quelle');
      zustand = { ti, ui, quelle, geist, dx: e.clientX - r.left, dy: e.clientY - r.top };
      try { g.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
    });
    g.addEventListener('pointermove', (e) => {
      if (!zustand) return;
      zustand.geist.style.left = (e.clientX - zustand.dx) + 'px';
      zustand.geist.style.top = (e.clientY - zustand.dy) + 'px';
      const ziel = ablage(e.clientX, e.clientY);
      teile.forEach((el) => el.classList.remove('drag-ziel'));
      if (ziel) teile[ziel.zti].classList.add('drag-ziel');
    });
    g.addEventListener('pointerup', (e) => {
      if (!zustand) return;
      const ziel = ablage(e.clientX, e.clientY);
      const { ti, ui } = zustand;
      aufraeumen();
      if (!ziel) return;
      const neu = SB_CORE.uebungVerschieben(t.teile, ti, ui, ziel.zti, ziel.zui);
      if (neu === t.teile) return;
      t.teile = neu;
      const alle = trainings();
      alle[alle.findIndex((x) => x.id === t.id)] = t;
      saveTrainings(alle);
      render();
    });
    g.addEventListener('pointercancel', aufraeumen);
  });
}

function bewegen(t, pos, dir) {
  const [ti, ui] = pos.split('-').map(Number);
  const list = t.teile[ti].uebungen;
  const j = ui + dir;
  if (j < 0 || j >= list.length) return;
  [list[ui], list[j]] = [list[j], list[ui]];
  const alle = trainings();
  alle[alle.findIndex((x) => x.id === t.id)] = t;
  saveTrainings(alle);
  render();
}

function uebungWaehlen(t, ti) {
  const teil = t.teile[ti];
  S.filter.tags = new Set([standardTagFuerTeil(teil.key)]);
  S._picker = { trainingId: t.id, ti };
  S.view = 'bibliothek';
  render();
  toast('Übung wählen – dann «Zu Training hinzufügen».');
}

/* Picker-Modus: Merkliste/Ziel erweitern */
function pickerBanner() {
  if (!S._picker) return '';
  const t = trainings().find((x) => x.id === S._picker.trainingId);
  if (!t) { S._picker = null; return ''; }
  return `<div class="karte" style="border-color:var(--gruen)">
    <div class="zeile"><strong class="grow">Auswahl für «${esc(t.titel || 'Training')}»</strong>
    <button class="mini sekundaer" id="picker-abbrechen">Abbrechen</button></div></div>`;
}

function trainingUebungHinzu(trainingId, uebungId) {
  const alle = trainings();
  const t = alle.find((x) => x.id === trainingId);
  if (!t) return;
  const ziel = S._picker && S._picker.trainingId === trainingId ? S._picker.ti : 0;
  t.teile[Math.min(ziel, t.teile.length - 1)].uebungen.push({ ref: 'sfv', uebungId: String(uebungId), dauer: '' });
  saveTrainings(alle);
}

/* ----- Kickstart-Vorlagen ----- */

function kickstartModal() {
  modal(html`
    <div class="kopf"><h3>Kickstart-Vorlagen</h3>
      <button class="mini sekundaer rechts" id="m-zu">Schliessen</button></div>
    <p class="muted klein">16 fertige Trainingseinheiten aus der SFV-Broschüre «Kickstart – Trainingsplanung Kinder- und Jugendfussball».</p>
    ${roh(S.kickstart.map((u) => `
      <div class="karte">
        <div class="zeile"><strong class="grow">TE ${u.nr}: ${esc(u.titel)}</strong>
        <span class="badge">${esc(u.bereich)}</span></div>
        ${u.kategorie ? `<p class="muted klein">${esc(u.kategorie)}</p>` : ''}
        <button class="mini" data-kick="${u.nr}">Als Training übernehmen</button>
      </div>`).join(''))}`);
  document.getElementById('m-zu').onclick = schliessen;
  document.querySelectorAll('#modal-root [data-kick]').forEach((b) => b.onclick = () => {
    kickstartUebernehmen(+b.dataset.kick);
  });
}

function kickstartUebernehmen(nr) {
  const u = S.kickstart.find((x) => x.nr === nr);
  if (!u) return;
  const schemaKey = u.bereich === 'Kinderfussball' ? 'kifu' : 'jufu';
  const t = {
    id: SB.store.uid(),
    teamId: S.teamId || (teams()[0] || {}).id,
    datum: '',
    titel: 'TE ' + nr + ': ' + u.titel,
    schema: schemaKey,
    quelle: 'SFV Kickstart Broschüre, Trainingsplanung Kinder- und Jugendfussball (S. ' + u.seiten.join('–') + ')',
    vorlagentext: u.text,
    teile: (S.schemas[schemaKey].teile || []).map((x) => (
      { key: x.key, name: x.name, dauer: x.dauer, notiz: '', uebungen: [] }))
  };
  const alle = trainings();
  alle.push(t);
  saveTrainings(alle);
  S.trainingId = t.id;
  S.view = 'trainings';
  schliessen();
  render();
  toast('Vorlage übernommen – jetzt Übungen ergänzen');
}

/* ----- Jahresplan ----- */

function phaseModal(phase, teamId) {
  modal(html`
    <div class="kopf"><h3>${phase ? 'Phase bearbeiten' : 'Phase hinzufügen'}</h3>
      <button class="mini sekundaer rechts" id="m-zu">Schliessen</button></div>
    <label class="feld"><span>Phase</span>
      <input type="text" id="p-name" value="${phase ? esc(phase.phase) : ''}" placeholder="z.B. Vorbereitung Herbst"></label>
    <div class="zeile">
      <label class="feld grow"><span>Von</span><input type="date" id="p-von" value="${phase ? esc(phase.von || '') : ''}"></label>
      <label class="feld grow"><span>Bis</span><input type="date" id="p-bis" value="${phase ? esc(phase.bis || '') : ''}"></label>
    </div>
    <label class="feld"><span>Ziel</span>
      <textarea id="p-ziel" placeholder="z.B. Aufbau Grundlagenausdauer, Standards festlegen">${phase ? esc(phase.ziel || '') : ''}</textarea></label>
    <label class="feld"><span>Schwerpunkte</span>
      <textarea id="p-schw" placeholder="z.B. Passspiel, Zweikampf, Torabschluss">${phase ? esc(phase.schwerpunkte || '') : ''}</textarea></label>
    <div class="zeile"><button id="p-save" class="grow">Speichern</button></div>`);
  document.getElementById('m-zu').onclick = schliessen;
  document.getElementById('p-save').onclick = () => {
    const name = document.getElementById('p-name').value.trim();
    if (!name) { toast('Bitte Phase benennen'); return; }
    const data = {
      id: phase ? phase.id : SB.store.uid(),
      teamId: phase ? phase.teamId : teamId,
      phase: name,
      von: document.getElementById('p-von').value,
      bis: document.getElementById('p-bis').value,
      ziel: document.getElementById('p-ziel').value.trim(),
      schwerpunkte: document.getElementById('p-schw').value.trim()
    };
    const all = jahresplan();
    const i = all.findIndex((p) => p.id === data.id);
    if (i >= 0) all[i] = data; else all.push(data);
    saveJahresplan(all);
    schliessen();
    renderPlanListe(data.teamId);
    render();
  };
}

/* ----- Einstellungen / Teilen / Import ----- */

function viewEinstellungen() {
  const eigeneListe = eigene();
  const merk = merkliste();
  const medienStand = SB.store.read('medien_import', null);
  $app().innerHTML = `
    <h2>Einstellungen</h2>
    <div class="karte">
      <h3>Eigene Übung erstellen</h3>
      <label class="feld"><span>Titel *</span>
        <input type="text" id="e-titel" placeholder="z.B. Passübung Doppelpass"></label>
      <label class="feld"><span>Dauer (Minuten)</span>
        <input type="number" id="e-dauer" min="0" max="120" inputmode="numeric" placeholder="z.B. 10"></label>
      <label class="feld"><span>Beschreibung</span>
        <textarea id="e-beschreibung" placeholder="Ablauf der Übung …"></textarea></label>
      <label class="feld"><span>Organisation</span>
        <textarea id="e-organisation" placeholder="Feldgrösse, Spieler, Material …"></textarea></label>
      <label class="feld"><span>Coaching</span>
        <textarea id="e-coaching" placeholder="Fokus, Korrekturhinweise …"></textarea></label>
      <label class="feld"><span>Link</span>
        <input type="url" id="e-link" placeholder="https://…"></label>
      <label class="feld"><span>Bild-URL (optional)</span>
        <input type="url" id="e-bild" placeholder="https://…/skizze.png"></label>
      <label class="feld"><span>Video-URL (optional)</span>
        <input type="url" id="e-video" placeholder="https://…/video.mp4"></label>
      <details class="zusatz"><summary>Level & Tags (optional)</summary>
        <div class="chips" id="e-level">${[10, 20, 30, 40, 50, 60].map((l) =>
          `<button class="chip" data-level="${l}">${esc(LEVEL_NAMEN[l])}</button>`).join('')}</div>
        <select id="e-tags" multiple size="6">${[...new Set(Object.values(S.tags).map((t) => t.group))].map((g) =>
          `<optgroup label="${esc(g)}">${Object.entries(S.tags).filter(([, t]) => t.group === g).map(([id, t]) =>
            `<option value="${id}">${esc(t.label)}</option>`).join('')}</optgroup>`).join('')}</select>
      </details>
      <div class="zeile mt"><button id="eigene-save" class="grow">Übung speichern</button></div>
    </div>
    <div class="karte">
      <h3>SFV-Übungsbibliothek</h3>
      <p class="klein">Die Übungen stammen aus der clubcorner.ch-Übungsbibliothek des SFV. Die Skizzen/Videos sind login-geschützt:
      melde dich <strong>einmalig</strong> im Safari auf clubcorner.ch an – Safari speichert die Anmeldung, und die Medienlinks
      aus der App öffnen direkt.</p>
      <a class="btn sekundaer" style="display:inline-block;text-decoration:none" href="https://www.clubcorner.ch/" target="_blank" rel="noopener">clubcorner.ch öffnen</a>
      <div class="zeile mt">
        <button id="s-bilder-import" class="grow">Alle Skizzen importieren (einmalig)</button>
      </div>
      <p class="muted klein" id="s-bilder-status">${medienStand
        ? `Letzter Import (${esc(medienStand.datum)}): ${medienStand.ok} neu, ${medienStand.haben} vorhanden, ${medienStand.fehl} fehlgeschlagen.`
        : 'Lädt alle Übungsskizzen einmalig in die App (offline verfügbar). Erfordert die Anmeldung auf clubcorner.ch.'}</p>
    </div>
    <div class="karte">
      <h3>Eigene Übungen (${eigeneListe.length})</h3>
      ${eigeneListe.length ? eigeneListe.map((u) => `
        <div class="zeile" style="margin:4px 0">
          <span class="grow klein">${esc(u.titel || 'Ohne Titel')}</span>
          <button class="mini gefahr" data-eigene-entf="${u.id}" aria-label="Löschen">✕</button>
        </div>`).join('') + `<button class="mini gefahr mt" id="eigene-clear">Alle eigenen Übungen löschen</button>`
        : '<p class="muted klein">Noch keine eigenen Übungen.</p>'}
    </div>
    <div class="karte">
      <h3>Merkliste (${merk.length})</h3>
      ${merk.length ? `<div class="chips">${merk.map((id) => {
        const u = uebungNachId(id);
        return u ? `<span class="chip">${esc(u.titel || 'Übung')}<button class="chip-x" data-merk-entf="${id}" aria-label="Aus Merkliste entfernen">✕</button></span>` : '';
      }).join('')}</div><button class="mini gefahr mt" id="merk-clear">Merkliste leeren</button>` : '<p class="muted klein">Leer. Übungen kannst du im Übungs-Popup auf die Merkliste setzen.</p>'}
    </div>
    <div class="karte">
      <h3>Sichern & Übertragen</h3>
      <div class="zeile">
        <button id="s-export">Alles exportieren</button>
        <button class="sekundaer" id="s-import">Import (Datei)</button>
        <input type="file" id="s-file" accept="application/json,.json" style="display:none">
      </div>
      <p class="muted klein">Trainings teilen: Training öffnen → «Teilen / Export». Die exportierte Datei kann in eine andere
      lokale SoccerBuddy-Installation importiert werden – mitgegebene Übungen werden dabei als eigene Übungen angelegt.</p>
    </div>
    <div class="karte">
      <h3>Installation auf dem iPhone</h3>
      <p class="klein">Diese App in Safari öffnen → <strong>Teilen</strong> → <strong>Zum Home-Bildschirm</strong>.
      Danach startet sie wie eine normale App – auch offline.</p>
    </div>
    <h2>Trainingsschemas</h2>
    ${Object.entries(S.schemas).map(([k, v]) => `
      <div class="karte">
        <h3>${esc(v.name)}</h3>
        <p class="muted klein">${esc(v.gesamt)} · Stufen: ${esc(v.stufen.join(', '))}</p>
        ${v.teile.map((t) => `
          <div class="teil"><div class="zeile"><strong class="grow">${esc(t.name)}</strong>
          <span class="badge">${esc(t.dauer || '')}</span></div>
          <p class="klein">${esc(t.beschreibung || '')}</p></div>`).join('')}
        <p class="muted klein">Quelle: ${esc(v.quelle || '')}</p>
      </div>`).join('')}`;
  const eigeneLevel = new Set();
  document.querySelectorAll('#e-level .chip').forEach((c) => {
    c.onclick = () => {
      const l = +c.dataset.level;
      if (eigeneLevel.has(l)) eigeneLevel.delete(l); else eigeneLevel.add(l);
      c.classList.toggle('aktiv');
    };
  });
  document.getElementById('eigene-save').onclick = () => {
    const titel = document.getElementById('e-titel').value.trim();
    if (!titel) { toast('Bitte Titel angeben'); return; }
    const coaching = document.getElementById('e-coaching').value.trim();
    const liste = eigene();
    liste.push({
      id: SB.store.uid(),
      titel,
      untertitel: '',
      beschreibung: document.getElementById('e-beschreibung').value.trim(),
      organisation: document.getElementById('e-organisation').value.trim(),
      dauer: document.getElementById('e-dauer').value.trim(),
      coaching: coaching ? { Notizen: coaching } : {},
      level: [...eigeneLevel],
      tags: [...document.getElementById('e-tags').selectedOptions].map((o) => +o.value),
      badges: [],
      link: document.getElementById('e-link').value.trim(),
      bild: document.getElementById('e-bild').value.trim(),
      video: document.getElementById('e-video').value.trim()
    });
    saveEigene(liste);
    toast('Eigene Übung gespeichert – sie erscheint in der Bibliothek');
    render();
  };
  const bi = document.getElementById('s-bilder-import');
  bi.onclick = async () => {
    const status = document.getElementById('s-bilder-status');
    const kandidaten = S.lib.filter((u) => u.bild);
    let ok = 0; let haben = 0; let fehl = 0;
    bi.disabled = true;
    for (let i = 0; i < kandidaten.length; i += 8) {
      await Promise.all(kandidaten.slice(i, i + 8).map(async (u) => {
        try {
          const lokal = await SB.medien.laden(u.bild);
          if (lokal) { haben += 1; return; }
          const res = await fetch(augehend(u.bild), { credentials: 'include' });
          if (!res.ok) throw new Error(res.status);
          const blob = await res.blob();
          if (!blob.type.startsWith('image/')) throw new Error('kein Bild');
          await SB.medien.speichern(u.bild, blob);
          ok += 1;
        } catch (err) { fehl += 1; }
      }));
      status.textContent = `Import läuft … ${Math.min(i + 8, kandidaten.length)} / ${kandidaten.length}`;
    }
    bi.disabled = false;
    SB.store.write('medien_import', {
      datum: new Date().toISOString().slice(0, 10), ok, haben, fehl
    });
    status.textContent = `Fertig: ${ok} neu importiert, ${haben} bereits vorhanden, ${fehl} fehlgeschlagen.`
      + (fehl ? ' Melde dich auf clubcorner.ch an und versuche es erneut.' : ' Skizzen sind jetzt offline verfügbar.');
  };
  document.getElementById('s-export').onclick = () => {
    SB.download('soccerbuddy-export.json', JSON.stringify({
      type: 'soccerbuddy-backup', version: 1, teams: teams(), trainings: trainings(),
      jahresplan: jahresplan(), eigene_uebungen: eigene(), settings: settings()
    }, null, 1));
  };
  document.getElementById('s-import').onclick = () => document.getElementById('s-file').click();
  document.getElementById('s-file').onchange = (e) => importDatei(e.target.files[0], false);
  document.querySelectorAll('[data-merk-entf]').forEach((b) => b.onclick = () => {
    saveMerkliste(merkliste().filter((id) => String(id) !== b.dataset.merkEntf));
    render();
  });
  document.querySelectorAll('[data-eigene-entf]').forEach((b) => b.onclick = () => {
    if (!confirm('Eigene Übung löschen?')) return;
    saveEigene(eigene().filter((u) => String(u.id) !== b.dataset.eigeneEntf));
    render();
  });
  const mc = document.getElementById('merk-clear');
  if (mc) mc.onclick = () => { saveMerkliste([]); render(); };
  const ec = document.getElementById('eigene-clear');
  if (ec) ec.onclick = () => { if (confirm('Alle eigenen Übungen löschen?')) { saveEigene([]); render(); } };
}

function trainingTeilen(t) {
  const payload = {
    type: 'soccerbuddy-training',
    version: 1,
    training: t,
    uebungen: t.teile.flatMap((teil) => teil.uebungen
      .filter((u) => u.ref === 'sfv')
      .map((u) => uebungNachId(u.uebungId)).filter(Boolean))
  };
  const text = JSON.stringify(payload, null, 1);
  if (navigator.share) {
    navigator.share({ title: 'SoccerBuddy Training', text: t.titel || 'Training' })
      .then(() => SB.download(trainingDateiName(t), text))
      .catch(() => SB.download(trainingDateiName(t), text));
  } else {
    SB.download(trainingDateiName(t), text);
  }
  toast('Export erstellt');
}

function trainingDateiName(t) {
  return 'soccerbuddy-training-' + (t.datum || 'ohne-datum') + '.json';
}

function importDatei(file, schliessend) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (data.type === 'soccerbuddy-training') {
        importTraining(data);
      } else if (data.type === 'soccerbuddy-backup') {
        saveTeams(data.teams || []);
        saveTrainings(data.trainings || []);
        saveJahresplan(data.jahresplan || []);
        saveEigene(data.eigene_uebungen || []);
        saveSettings(data.settings || { verein: '', links: [] });
        toast('Backup importiert');
        render();
      } else {
        toast('Unbekanntes Dateiformat');
      }
    } catch (e) {
      toast('Datei konnte nicht gelesen werden');
    }
  };
  reader.readAsText(file);
}

function importTraining(data) {
  const t = data.training;
  if (!t || !t.teile) { toast('Ungültige Trainingsdatei'); return; }
  const bekannnt = new Set(S.lib.map((u) => String(u.id)));
  const eigeneListe = eigene();
  const idMap = {};
  (data.uebungen || []).forEach((u) => {
    if (bekannnt.has(String(u.id))) return;
    const neuId = SB.store.uid();
    idMap[String(u.id)] = neuId;
    eigeneListe.push({ id: neuId, titel: u.titel, beschreibung: u.beschreibung, organisation: u.organisation,
      dauer: u.dauer, badges: u.badges || [], level: u.level || [], tags: u.tags || [], coaching: u.coaching || {} });
  });
  saveEigene(eigeneListe);
  const team = aktuellesTeam();
  t.id = SB.store.uid();
  t.teamId = (team && team.id) || (teams()[0] || {}).id || null;
  t.datum = t.datum || '';
  t.quelle = (t.quelle ? t.quelle + ' · ' : '') + 'importiert';
  t.teile.forEach((teil) => {
    teil.uebungen = (teil.uebungen || []).map((u) => u.ref === 'sfv'
      ? { ref: 'sfv', uebungId: idMap[String(u.uebungId)] || u.uebungId, dauer: u.dauer }
      : u);
  });
  const alle = trainings();
  alle.push(t);
  saveTrainings(alle);
  S.view = 'trainings';
  S.trainingId = t.id;
  render();
  toast('Training importiert');
}

/* ---------- Init ---------- */

document.getElementById('main-nav').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  S.view = b.dataset.view;
  S.trainingId = null;
  S._picker = null;
  render();
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

ladeBasisdaten().then(() => render()).catch(() => {
  $app().innerHTML = '<p class="leer">Daten konnten nicht geladen werden. Bitte einmal online öffnen – danach funktioniert die App offline.</p>';
});
