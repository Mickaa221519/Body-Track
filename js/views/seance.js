// Programmes, séance en cours (séries, minuteur de repos), historique et progrès.
import { h, esc, toast, sheet, fmt, fmtDate, confirmBox, lineChart } from '../ui.js';
import { estimate1RM, parseDay, dayKey } from '../calc.js';
import { all, put, del, kvGet, kvSet, uid } from '../store.js';
import { loadExercises } from '../data.js';
import { today, getPrograms, setPrograms } from '../state.js';
import { pickExercise, openExercise, imgSrc } from './exercices.js';

export const JOURS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
export const weekday = (d = new Date()) => (d.getDay() + 6) % 7; // 0 = lundi
const isCardio = e => e?.cat === 'cardio';
let timer = null;

export async function render(root) {
  const cur = await kvGet('current');
  if (cur) return sessionView(root, cur);
  const [programs, sessions, exList] = await Promise.all([getPrograms(), all('sessions'), loadExercises()]);
  sessions.sort((a, b) => b.start - a.start);
  const wd = weekday();
  const el = h(`<div>
    <h1>Séance</h1>
    <h2 style="margin-top:0">Mes programmes</h2>
    <div id="progs"></div>
    <div class="grid2" style="margin-bottom:12px"><button id="newp">+ Programme</button><button id="free">Séance libre</button></div>
    <a class="btn block" href="#exercices" style="width:100%;margin-bottom:12px">Bibliothèque d'exercices (${exList.length})</a>
    <h2>Progrès</h2><div id="prog"></div>
    <h2>Ce mois-ci</h2><div class="card" id="cal"></div>
    <h2>Historique</h2><div id="hist"></div>
  </div>`);
  root.append(el);
  const redraw = () => { root.replaceChildren(); render(root); };

  el.querySelector('#progs').innerHTML = programs.map(p => `<div class="card">
      <div class="row"><div class="grow"><h3>${esc(p.nom)}</h3><small>${p.items.length} exercice${p.items.length > 1 ? 's' : ''} · ${p.jours.length ? p.jours.map(j => ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'][j]).join(', ') : 'pas de jour fixé'}${p.jours.includes(wd) ? ' · <b style="color:var(--acc)">aujourd\'hui</b>' : ''}</small></div>
      <button class="small ghost" data-edit="${p.id}">Modifier</button><button class="small primary" data-start="${p.id}">Commencer</button></div></div>`).join('')
    || '<p class="empty">Crée ton premier programme : tes séances types, que tu réutilises à chaque fois.</p>';
  el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => editProgram(programs.find(p => p.id === b.dataset.edit), redraw));
  el.querySelectorAll('[data-start]').forEach(b => b.onclick = () => startSession(programs.find(p => p.id === b.dataset.start)).then(redraw));
  el.querySelector('#newp').onclick = () => editProgram(null, redraw);
  el.querySelector('#free').onclick = () => startSession(null).then(redraw);

  drawCalendar(el.querySelector('#cal'), sessions);
  drawProgress(el.querySelector('#prog'), sessions, exList);
  el.querySelector('#hist').innerHTML = sessions.slice(0, 20).map(s => `<div class="card"><div class="row"><div class="grow"><h3>${esc(s.nom)}</h3>
      <small>${esc(fmtDate(new Date(s.start), { weekday: 'short', day: 'numeric', month: 'short' }))} · ${s.minutes} min · ${s.items.reduce((n, i) => n + i.sets.filter(x => x.done).length, 0)} séries</small></div>
      <button class="ghost small" data-dels="${s.id}" aria-label="Supprimer la séance">✕</button></div>
      <small class="mute">${esc(s.items.map(i => i.nom).join(' · '))}</small></div>`).join('') || '<p class="empty">Aucune séance pour l\'instant.</p>';
  el.querySelectorAll('[data-dels]').forEach(b => b.onclick = async () => {
    if (await confirmBox('Supprimer cette séance de l\'historique ?', 'Supprimer', true)) { await del('sessions', b.dataset.dels); redraw(); }
  });
}

function drawCalendar(box, sessions) {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const first = new Date(y, m, 1), nDays = new Date(y, m + 1, 0).getDate();
  const on = new Set(sessions.map(s => s.day));
  const pad = (first.getDay() + 6) % 7;
  box.innerHTML = `<p style="margin-bottom:8px"><b>${esc(fmtDate(now, { month: 'long', year: 'numeric' }))}</b> · ${[...on].filter(d => d.startsWith(dayKey(first).slice(0, 7))).length} séance(s)</p>
    <div class="cal">${JOURS.map(j => `<span>${j}</span>`).join('')}${'<span></span>'.repeat(pad)}${Array.from({ length: nDays }, (_, i) => {
      const k = dayKey(new Date(y, m, i + 1));
      return `<span class="${on.has(k) ? 'on' : ''}${k === today() ? ' today' : ''}">${i + 1}</span>`;
    }).join('')}</div>`;
}

function drawProgress(box, sessions, exList) {
  const byEx = new Map();
  for (const s of sessions.slice().reverse()) {
    for (const it of s.items) {
      const done = it.sets.filter(x => x.done);
      if (!done.length) continue;
      const rm = Math.max(...done.map(x => estimate1RM(+x.kg || 0, +x.reps || 0)));
      const vol = done.reduce((n, x) => n + (+x.kg || 0) * (+x.reps || 0), 0);
      const km = done.reduce((n, x) => n + (+x.km || 0), 0);
      if (!byEx.has(it.exId)) byEx.set(it.exId, { nom: it.nom, pts: [] });
      byEx.get(it.exId).pts.push({ day: s.day, rm, vol, km, min: done.reduce((n, x) => n + (+x.min || 0), 0) });
    }
  }
  if (!byEx.size) { box.innerHTML = '<p class="empty">Tes courbes apparaîtront après tes premières séances.</p>'; return; }
  const ids = [...byEx.keys()];
  box.innerHTML = `<div class="card"><select id="pe" aria-label="Exercice">${ids.map(id => `<option value="${esc(id)}">${esc(byEx.get(id).nom)}</option>`).join('')}</select>
    <div class="seg" role="group" style="margin:10px 0"><button data-m="rm" aria-pressed="true">Charge max (1RM estimé)</button><button data-m="vol" aria-pressed="false">Volume</button></div>
    <div id="pc"></div></div>`;
  let metric = 'rm';
  const draw = () => {
    const id = box.querySelector('#pe').value;
    const cardio = isCardio(exList.find(e => e.id === id));
    const m = cardio ? (metric === 'rm' ? 'km' : 'min') : metric;
    const unit = { rm: 'kg', vol: 'kg', km: 'km', min: 'min' }[m];
    lineChart(box.querySelector('#pc'), byEx.get(id).pts.map(p => ({ label: fmtDate(parseDay(p.day), { day: 'numeric', month: 'short' }), y: p[m] })), unit);
    const segBtns = box.querySelectorAll('[data-m]');
    segBtns[0].textContent = cardio ? 'Distance' : 'Charge max (1RM estimé)';
    segBtns[1].textContent = cardio ? 'Durée' : 'Volume';
  };
  box.querySelector('#pe').onchange = draw;
  box.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { metric = b.dataset.m; box.querySelectorAll('[data-m]').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
  draw();
}

// ---------- Programmes ----------
function editProgram(p, done) {
  const prog = p ? structuredClone(p) : { id: uid(), nom: '', jours: [], items: [] };
  const el = h('<div></div>');
  const close = sheet(el);
  const draw = () => {
    el.innerHTML = `<h2 style="margin-top:0">${p ? 'Modifier le programme' : 'Nouveau programme'}</h2>
      <div class="field"><label for="pn">Nom</label><input id="pn" value="${esc(prog.nom)}" placeholder="Haut du corps, Jambes, Course…"></div>
      <label>Jours</label><div class="row" style="gap:6px;margin-bottom:12px">${JOURS.map((j, i) => `<button class="small" style="flex:1;padding:6px 0" data-j="${i}" aria-pressed="${prog.jours.includes(i)}">${j}</button>`).join('')}</div>
      <ul class="list">${prog.items.map((it, i) => `<li style="flex-wrap:wrap"><div class="grow" style="flex-basis:100%"><b>${i + 1}. ${esc(it.nom)}</b></div>
        ${it.cardio ? '<small class="grow mute">Cardio : durée et distance pendant la séance</small>' : `<div class="row grow" style="gap:6px"><input aria-label="Séries" type="number" inputmode="numeric" min="1" value="${it.sets}" data-f="sets" data-i="${i}" style="width:60px"><span class="mute">×</span><input aria-label="Répétitions" type="number" inputmode="numeric" min="1" value="${it.reps}" data-f="reps" data-i="${i}" style="width:60px"><span class="mute">rép.</span><input aria-label="Repos en secondes" type="number" inputmode="numeric" min="0" step="15" value="${it.rest}" data-f="rest" data-i="${i}" style="width:70px"><span class="mute">s</span></div>`}
        <button class="ghost small" data-up="${i}" aria-label="Monter" ${i ? '' : 'disabled'}>↑</button><button class="ghost small" data-rm="${i}" aria-label="Retirer">✕</button></li>`).join('')}</ul>
      <button class="block" id="addx" style="margin:10px 0">+ Ajouter un exercice</button>
      <div class="grid2">${p ? '<button class="danger" id="delp">Supprimer</button>' : '<span></span>'}<button class="primary" id="savep">Enregistrer</button></div>`;
    el.querySelector('#pn').oninput = e => { prog.nom = e.target.value; };
    el.querySelectorAll('[data-j]').forEach(b => b.onclick = () => {
      const j = +b.dataset.j;
      prog.jours = prog.jours.includes(j) ? prog.jours.filter(x => x !== j) : [...prog.jours, j].sort();
      b.setAttribute('aria-pressed', prog.jours.includes(j));
    });
    el.querySelectorAll('[data-f]').forEach(i => i.onchange = () => { prog.items[+i.dataset.i][i.dataset.f] = Math.max(0, +i.value || 0); });
    el.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const i = +b.dataset.up; [prog.items[i - 1], prog.items[i]] = [prog.items[i], prog.items[i - 1]]; draw(); });
    el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { prog.items.splice(+b.dataset.rm, 1); draw(); });
    el.querySelector('#addx').onclick = async () => {
      const e = await pickExercise();
      if (e) { prog.items.push({ exId: e.id, nom: e.nom, cardio: isCardio(e), sets: 3, reps: 10, rest: 90 }); draw(); }
    };
    el.querySelector('#savep').onclick = async () => {
      if (!prog.nom.trim()) { toast('Donne un nom au programme'); return; }
      if (!prog.items.length) { toast('Ajoute au moins un exercice'); return; }
      const list = await getPrograms();
      const i = list.findIndex(x => x.id === prog.id);
      if (i >= 0) list[i] = prog; else list.push(prog);
      await setPrograms(list); close(); done();
    };
    el.querySelector('#delp')?.addEventListener('click', async () => {
      if (!await confirmBox(`Supprimer le programme « ${prog.nom} » ?`, 'Supprimer', true)) return;
      await setPrograms((await getPrograms()).filter(x => x.id !== prog.id)); close(); done();
    });
  };
  draw();
}

// ---------- Séance en cours ----------
async function lastSetsFor(exId) {
  const s = (await all('sessions')).filter(x => x.items.some(i => i.exId === exId)).sort((a, b) => b.start - a.start)[0];
  return s ? s.items.find(i => i.exId === exId).sets.filter(x => x.done) : [];
}

async function makeItem(src) {
  const prev = await lastSetsFor(src.exId);
  const n = src.cardio ? 1 : (src.sets || 3);
  const sets = Array.from({ length: n }, (_, k) => {
    const p = prev[Math.min(k, prev.length - 1)];
    return src.cardio ? { min: p?.min ?? '', km: p?.km ?? '', done: false } : { reps: p?.reps ?? src.reps ?? 10, kg: p?.kg ?? '', done: false };
  });
  return { exId: src.exId, nom: src.nom, cardio: !!src.cardio, rest: src.rest ?? 90, sets };
}

export async function startSession(program) {
  const items = [];
  for (const it of program?.items || []) items.push(await makeItem(it));
  const cur = { id: uid(), start: Date.now(), programId: program?.id || null, nom: program?.nom || 'Séance libre', items };
  await kvSet('current', cur);
  location.hash = '#seance';
}

async function sessionView(root, cur) {
  const exList = await loadExercises();
  const save = () => kvSet('current', cur);
  const el = h('<div></div>');
  root.append(el);
  const draw = () => {
    const mins = Math.max(0, Math.round((Date.now() - cur.start) / 60000));
    el.innerHTML = `<div class="row"><div class="grow"><h1 style="margin-bottom:4px">${esc(cur.nom)}</h1><small>Commencée il y a ${mins} min</small></div></div>
      ${cur.items.map((it, i) => `<div class="card">
        <div class="row" style="margin-bottom:8px"><button class="item ghost" data-info="${i}" style="justify-content:flex-start;padding:0;flex:1;text-align:left">
          ${exList.find(e => e.id === it.exId)?.img ? `<img class="thumb" alt="" src="${imgSrc({ id: it.exId })}">` : ''}<b>${esc(it.nom)}</b></button>
          <button class="ghost small" data-rmx="${i}" aria-label="Retirer l'exercice">✕</button></div>
        <div class="set mute" style="font-size:13px"><span>#</span><span style="text-align:center">${it.cardio ? 'Minutes' : 'Répétitions'}</span><span style="text-align:center">${it.cardio ? 'km' : 'kg'}</span><span></span></div>
        ${it.sets.map((s, k) => `<div class="set"><span class="mute">${k + 1}</span>
          <input type="number" inputmode="decimal" aria-label="${it.cardio ? 'Minutes' : 'Répétitions'} série ${k + 1}" data-i="${i}" data-k="${k}" data-f="${it.cardio ? 'min' : 'reps'}" value="${esc(it.cardio ? s.min : s.reps)}">
          <input type="number" inputmode="decimal" step="0.5" aria-label="${it.cardio ? 'Kilomètres' : 'Kilos'} série ${k + 1}" data-i="${i}" data-k="${k}" data-f="${it.cardio ? 'km' : 'kg'}" value="${esc(it.cardio ? s.km : s.kg)}">
          <button class="done" data-done="${i}:${k}" aria-pressed="${s.done}" aria-label="Série faite">✓</button></div>`).join('')}
        ${it.cardio ? '' : `<div class="row"><button class="small ghost" data-adds="${i}">+ Série</button>${it.sets.length > 1 ? `<button class="small ghost" data-rms="${i}">− Série</button>` : ''}<span class="grow"></span><small>Repos ${it.rest} s</small></div>`}
      </div>`).join('')}
      <button class="block" id="addx" style="margin-bottom:12px">+ Ajouter un exercice</button>
      <div class="grid2"><button class="danger" id="cancel">Abandonner</button><button class="primary" id="finish">Terminer la séance</button></div>`;
    el.querySelectorAll('input[data-f]').forEach(inp => inp.onchange = () => { cur.items[+inp.dataset.i].sets[+inp.dataset.k][inp.dataset.f] = inp.value === '' ? '' : +inp.value; save(); });
    el.querySelectorAll('[data-done]').forEach(b => b.onclick = () => {
      const [i, k] = b.dataset.done.split(':').map(Number);
      const s = cur.items[i].sets[k];
      s.done = !s.done;
      b.setAttribute('aria-pressed', s.done);
      save();
      if (s.done && !cur.items[i].cardio && cur.items[i].rest > 0) startTimer(cur.items[i].rest);
    });
    el.querySelectorAll('[data-adds]').forEach(b => b.onclick = () => { const it = cur.items[+b.dataset.adds]; const l = it.sets[it.sets.length - 1]; it.sets.push({ reps: l?.reps ?? 10, kg: l?.kg ?? '', done: false }); save(); draw(); });
    el.querySelectorAll('[data-rms]').forEach(b => b.onclick = () => { cur.items[+b.dataset.rms].sets.pop(); save(); draw(); });
    el.querySelectorAll('[data-rmx]').forEach(b => b.onclick = async () => { if (await confirmBox('Retirer cet exercice de la séance ?', 'Retirer', true)) { cur.items.splice(+b.dataset.rmx, 1); save(); draw(); } });
    el.querySelectorAll('[data-info]').forEach(b => b.onclick = () => { const e = exList.find(x => x.id === cur.items[+b.dataset.info].exId); if (e) openExercise(e); });
    el.querySelector('#addx').onclick = async () => {
      const e = await pickExercise();
      if (e) { cur.items.push(await makeItem({ exId: e.id, nom: e.nom, cardio: isCardio(e), sets: 3, reps: 10, rest: 90 })); save(); draw(); }
    };
    el.querySelector('#cancel').onclick = async () => {
      if (!await confirmBox('Abandonner cette séance ? Rien ne sera enregistré.', 'Abandonner', true)) return;
      stopTimer(); await kvSet('current', null); root.replaceChildren(); render(root);
    };
    el.querySelector('#finish').onclick = async () => {
      const doneSets = cur.items.reduce((n, it) => n + it.sets.filter(s => s.done).length, 0);
      if (!doneSets && !await confirmBox('Aucune série cochée. Terminer quand même ?', 'Terminer')) return;
      stopTimer();
      const end = Date.now();
      const cardioMin = cur.items.filter(i => i.cardio).reduce((n, i) => n + i.sets.reduce((m, s) => m + (s.done ? +s.min || 0 : 0), 0), 0);
      const minutes = Math.max(1, Math.round((end - cur.start) / 60000), cardioMin);
      const session = { ...cur, end, minutes, day: dayKey(new Date(cur.start)), items: cur.items.filter(i => i.sets.some(s => s.done)) };
      await put('sessions', session);
      await kvSet('current', null);
      toast(`Séance enregistrée : ${minutes} min`);
      root.replaceChildren(); render(root);
    };
  };
  draw();
}

function stopTimer() { if (timer) { clearInterval(timer.iv); timer.el.remove(); timer = null; } }

function startTimer(sec) {
  stopTimer();
  const end = Date.now() + sec * 1000;
  const el = h('<div class="timer" role="timer" aria-live="polite"><div class="grow"><small style="color:inherit;opacity:.7">Repos</small><div class="big num" id="tt"></div></div><button class="small" id="m15">−15</button><button class="small" id="p15">+15</button><button class="small" id="sk">Passer</button></div>');
  document.body.append(el);
  timer = { el, end };
  const tick = () => {
    const left = Math.max(0, Math.round((timer.end - Date.now()) / 1000));
    el.querySelector('#tt').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (left <= 0) { try { navigator.vibrate?.([200, 100, 200]); } catch { /* */ } toast('Repos terminé, série suivante !'); stopTimer(); }
  };
  timer.iv = setInterval(tick, 250);
  el.querySelector('#m15').onclick = () => { timer.end -= 15000; tick(); };
  el.querySelector('#p15').onclick = () => { timer.end += 15000; tick(); };
  el.querySelector('#sk').onclick = stopTimer;
  tick();
}

addEventListener('hashchange', () => { if (!location.hash.startsWith('#seance')) stopTimer(); });
