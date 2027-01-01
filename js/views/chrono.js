// Onglet Chrono : la séance choisie, exercice par exercice, avec le chronomètre
// de séance et le minuteur de repos (alerte 15 s avant la fin).
import { h, esc } from '../ui.js';
import { fmtClock, playlistLink } from '../calc.js';
import { kvGet, kvSet } from '../store.js';
import { loadExercises } from '../data.js';
import { getPrograms, getProfile } from '../state.js';
import { startSession, weekday, makeItem, isCardio, itemField, withTimed } from './seance.js';
import { isTimed } from '../calc.js';
import { imgSrc, hasImg, openExercise, pickExercise } from './exercices.js';
import { onRest, startRest, adjustRest, stopRest, info } from '../timer.js';

const PRESETS = [60, 90, 120, 180];
let cleanup = () => {};

export async function render(root) {
  cleanup();
  const [cur, profile] = await Promise.all([kvGet('current'), getProfile()]);
  const music = musicButton(profile.playlist);
  const el = h('<div></div>');
  root.append(el);
  const offs = [];
  cleanup = () => { offs.forEach(f => f()); offs.length = 0; cleanup = () => {}; };

  if (!cur) {
    const programs = await getPrograms();
    const wd = weekday();
    programs.sort((a, b) => b.jours.includes(wd) - a.jours.includes(wd));
    el.innerHTML = `<h1>Chrono</h1>
      <div class="card"><h3>Choisis ta séance</h3>
        <div id="choix">${programs.map(p => `<button class="block${p.jours.includes(wd) ? ' primary' : ''}" data-start="${p.id}" style="margin-top:8px">
          ${esc(p.nom)}${p.jours.includes(wd) ? ' · aujourd\'hui' : ''}</button>`).join('')}
          <button class="block" id="free" style="margin-top:8px">Séance libre</button></div>
        ${programs.length ? '' : '<p class="mute" style="margin-top:10px">Astuce : crée tes programmes dans l\'onglet Séance pour les retrouver ici.</p>'}
      </div>
      <h2>Minuteur de repos</h2><div id="rest"></div>
      <div style="margin-top:12px">${music}</div>`;
    const go = async p => { await startSession(p, '#chrono'); root.replaceChildren(); render(root); };
    el.querySelectorAll('[data-start]').forEach(b => b.onclick = () => go(programs.find(p => p.id === b.dataset.start)));
    el.querySelector('#free').onclick = () => go(null);
    offs.push(restCard(el.querySelector('#rest')));
    return;
  }

  // ---------- Séance en cours ----------
  const exList = await loadExercises();
  cur.items.forEach(it => withTimed(it, exList));
  const save = () => kvSet('current', cur);
  const firstTodo = () => {
    const i = cur.items.findIndex(it => it.sets.some(s => !s.done));
    return i < 0 ? Math.max(0, cur.items.length - 1) : i;
  };
  let focus = Number.isInteger(cur.focus) && cur.items[cur.focus] ? cur.focus : firstTodo();

  el.innerHTML = `<div class="row" style="align-items:flex-end"><div class="grow"><small>${esc(cur.nom)}</small>
      <div class="big num" id="sw" aria-label="Temps de séance" style="font-size:40px;font-weight:700;line-height:1.1"></div></div>
      <a class="btn small ghost" href="#seance">Voir tout</a></div>
    <div style="margin-top:10px">${music}</div>
    <div id="rest" style="margin-top:12px"></div>
    <div id="ex"></div>
    <button class="block" id="addx" style="margin-top:12px">+ Ajouter un exercice</button>`;

  const sw = el.querySelector('#sw');
  const tickSw = () => { sw.textContent = fmtClock((Date.now() - cur.start) / 1000); };
  tickSw();
  const swIv = setInterval(tickSw, 1000);
  offs.push(() => clearInterval(swIv));
  offs.push(restCard(el.querySelector('#rest')));
  offs.push(keepAwake());

  const exBox = el.querySelector('#ex');
  const drawEx = () => {
    if (!cur.items.length) {
      exBox.innerHTML = `<div class="card"><p style="margin:0">Aucun exercice pour l'instant : ajoute-les au fur et à mesure.</p></div>`;
      return;
    }
    const it = cur.items[focus];
    const e = exList.find(x => x.id === it.exId);
    const k = it.sets.findIndex(s => !s.done);
    const allDone = cur.items.every(x => x.sets.every(s => s.done));
    const s = it.sets[k] ?? it.sets[it.sets.length - 1];
    const f1 = itemField(it), f2 = it.cardio ? 'km' : 'kg';
    const next = cur.items.slice(focus + 1).find(x => x.sets.some(y => !y.done)) || cur.items.slice(0, focus).find(x => x.sets.some(y => !y.done));
    exBox.innerHTML = `<div class="card">
        <div class="row" style="margin-bottom:10px">
          <button class="ghost small" id="prev" aria-label="Exercice précédent" ${focus === 0 ? 'disabled' : ''}>‹</button>
          <button class="ghost grow" id="info" style="justify-content:flex-start;gap:10px;text-align:left;padding:0">
            ${hasImg(e) ? `<img class="thumb" alt="" src="${esc(imgSrc(e))}">` : ''}<span><b>${esc(it.nom)}</b><br><small>Exercice ${focus + 1} / ${cur.items.length}</small></span></button>
          <button class="ghost small" id="next" aria-label="Exercice suivant" ${focus >= cur.items.length - 1 ? 'disabled' : ''}>›</button>
        </div>
        <div class="row" style="gap:6px;margin-bottom:12px;flex-wrap:wrap">${it.sets.map((x, j) => `<span class="chip${x.done ? ' on' : ''}${j === k ? ' cur' : ''}">${j + 1}${x.done ? ' ✓' : ''}</span>`).join('')}</div>
        ${k < 0 ? `<p class="mute">Toutes les séries de cet exercice sont faites.</p>` : `
        <h3>Série ${k + 1} / ${it.sets.length}</h3>
        <div class="grid2" style="margin-bottom:12px">
          <label><small>${it.cardio ? 'Minutes' : it.timed ? 'Secondes' : it.repsMax ? `Répétitions (objectif ${it.reps}-${it.repsMax})` : 'Répétitions'}</small><input id="v1" type="number" inputmode="decimal" value="${esc(s[f1])}"></label>
          <label><small>${it.cardio ? 'Kilomètres' : it.timed ? 'Lest (kg, facultatif)' : 'Kilos'}</small><input id="v2" type="number" inputmode="decimal" step="0.5" value="${esc(s[f2])}"></label>
        </div>
        ${it.timed ? `<button class="block" id="hold" style="margin-bottom:8px">⏱ Lancer le chrono (${esc(s.sec || 30)} s)</button>` : ''}
        <button class="primary block big-btn" id="done">Série faite ✓${!it.cardio && it.rest > 0 ? ` <small style="color:inherit;opacity:.75">· repos ${fmtClock(it.rest)}</small>` : ''}</button>`}
        ${allDone ? `<p style="margin:12px 0 0"><b>Tout est fait, bravo ! 🎉</b></p><a class="btn primary block" href="#seance" style="margin-top:8px">Terminer la séance</a>`
          : next && next !== it ? `<p class="mute" style="margin:12px 0 0">À suivre : ${esc(next.nom)}</p>` : ''}
      </div>`;
    exBox.querySelector('#prev').onclick = () => { focus--; cur.focus = focus; save(); drawEx(); };
    exBox.querySelector('#next').onclick = () => { focus++; cur.focus = focus; save(); drawEx(); };
    exBox.querySelector('#info').onclick = () => { if (e) openExercise(e); };
    const v1 = exBox.querySelector('#v1'), v2 = exBox.querySelector('#v2');
    if (v1) v1.onchange = () => { s[f1] = v1.value === '' ? '' : +v1.value; save(); };
    if (v2) v2.onchange = () => { s[f2] = v2.value === '' ? '' : +v2.value; save(); };
    exBox.querySelector('#hold')?.addEventListener('click', () => { const t = v1.value === '' ? 30 : +v1.value; startRest(t, 'Gainage'); });
    const done = exBox.querySelector('#done');
    if (done) done.onclick = () => {
      s[f1] = v1.value === '' ? '' : +v1.value;
      s[f2] = v2.value === '' ? '' : +v2.value;
      s.done = true;
      // La série suivante reprend les mêmes valeurs si elle est vide.
      const n = it.sets[k + 1];
      if (n && !n.done) { if (n[f1] === '') n[f1] = s[f1]; if (n[f2] === '') n[f2] = s[f2]; }
      if (it.sets.every(x => x.done)) focus = firstTodo();
      cur.focus = focus;
      save();
      const rest = !it.cardio && it.rest > 0 && cur.items.some(x => x.sets.some(y => !y.done));
      if (rest) startRest(it.rest);
      else if (cur.items.every(x => x.sets.every(y => y.done))) stopRest(); // séance finie : plus besoin de repos
      drawEx();
    };
  };
  drawEx();

  // Ajout d'un exercice en cours de route : il devient l'exercice affiché.
  el.querySelector('#addx').onclick = async () => {
    const e = await pickExercise();
    if (!e) return;
    cur.items.push(await makeItem({ exId: e.id, nom: e.nom, cardio: isCardio(e), timed: isTimed(e), sets: 3, reps: 10, sec: 30, rest: 90 }));
    if (!exList.some(x => x.id === e.id)) exList.push(e);
    focus = cur.items.length - 1; cur.focus = focus;
    await save(); drawEx();
  };
}

// Bouton « Ma playlist » : ouvre la playlist dans Deezer / Apple Music / Spotify.
function musicButton(link) {
  const r = playlistLink(link);
  if (!r) return '<a class="btn block ghost" id="music" href="#profil">🎵 Ajouter ma playlist</a>';
  const href = r.app || r.url;
  return `<a class="btn block" id="music" href="${esc(href)}"${r.app ? '' : ' target="_blank" rel="noopener"'}>🎵 Ma playlist <small style="color:inherit;opacity:.7">· ${esc(r.service)}</small></a>`;
}

// Carte du minuteur de repos (grand affichage).
function restCard(box) {
  let lastPhase = null;
  const draw = i => {
    const phase = i && i.phase !== 'fini' ? i.phase : null;
    if (phase !== lastPhase || !box.firstChild) {
      lastPhase = phase;
      box.innerHTML = phase
        ? `<div class="card rest ${phase === 'alerte' ? 'alerte' : ''}" role="timer" aria-live="polite">
            <small id="rl">${i.label !== 'Repos' ? `${esc(i.label)} — tiens bon !` : phase === 'alerte' ? 'Plus que 15 s — prépare-toi !' : 'Repos'}</small>
            <div class="num" id="rt"></div>
            <div class="bar"><i id="rb"></i></div>
            <div class="row" style="margin-top:12px;gap:8px"><button class="grow" id="m15">−15 s</button><button class="grow" id="p15">+15 s</button><button class="grow" id="sk">Passer</button></div>
          </div>`
        : `<div class="card"><small>${i?.phase === 'fini' ? '<b style="color:var(--ok)">C\'est reparti !</b> · ' : ''}Lancer un repos</small>
            <div class="row" style="gap:8px;margin-top:8px">${PRESETS.map(p => `<button class="grow" data-p="${p}">${fmtClock(p)}</button>`).join('')}</div></div>`;
      box.querySelectorAll('[data-p]').forEach(b => b.onclick = () => startRest(+b.dataset.p));
      box.querySelector('#m15')?.addEventListener('click', () => adjustRest(-15));
      box.querySelector('#p15')?.addEventListener('click', () => adjustRest(15));
      box.querySelector('#sk')?.addEventListener('click', stopRest);
    }
    if (phase) {
      box.querySelector('#rt').textContent = fmtClock(Math.ceil(i.left));
      box.querySelector('#rb').style.width = `${Math.min(100, 100 * i.left / i.total)}%`;
    }
  };
  draw(info());
  return onRest(draw);
}

// Garder l'écran allumé pendant la séance (si le téléphone le permet).
function keepAwake() {
  let lock = null, on = true;
  const ask = async () => { try { if (on && document.visibilityState === 'visible') lock = await navigator.wakeLock?.request('screen'); } catch { /* refusé */ } };
  const vis = () => { if (document.visibilityState === 'visible') ask(); };
  document.addEventListener('visibilitychange', vis);
  ask();
  return () => { on = false; document.removeEventListener('visibilitychange', vis); lock?.release().catch(() => {}); };
}

addEventListener('hashchange', () => { if (!location.hash.startsWith('#chrono')) cleanup(); });
