// Minuteur de repos partagé par toute l'appli : un seul repos à la fois,
// alerte 15 s avant la fin (bip + vibration), signal à la fin.
// Il continue quand on change d'onglet (petite barre en bas) et survit à un rechargement.
import { kvGet, kvSet } from './store.js';
import { restPhase, fmtClock } from './calc.js';
import { h, toast } from './ui.js';

let state = null;            // { end, total, warned, label }
let iv = null;
let bar = null;
const subs = new Set();

/** S'abonner aux changements (chaque ~250 ms pendant un repos). Renvoie la fonction de désabonnement. */
export function onRest(fn) { subs.add(fn); fn(info()); return () => subs.delete(fn); }

/** État courant : null si pas de repos, sinon { left (s), total (s), phase }. */
export function info() {
  if (!state) return null;
  const leftMs = state.end - Date.now();
  return { left: Math.max(0, leftMs / 1000), total: state.total / 1000, phase: restPhase(leftMs, state.total), label: state.label || 'Repos' };
}

/** Lance un compte à rebours : un repos, ou le temps d'une série tenue (label « Gainage »…). */
export function startRest(sec, label = 'Repos') {
  if (!(sec > 0)) return;
  state = { end: Date.now() + sec * 1000, total: sec * 1000, warned: false, label };
  run();
}
export function adjustRest(deltaSec) {
  if (!state) return;
  state.end += deltaSec * 1000;
  state.total = Math.max(1000, state.total + deltaSec * 1000);
  if (state.end - Date.now() > 15_000) state.warned = false;
  run();
}
export function stopRest() { state = null; run(); }

function run() {
  kvSet('rest', state).catch(() => {});
  clearInterval(iv); iv = null;
  if (state) iv = setInterval(tick, 250);
  tick();
}

function tick() {
  const i = info();
  if (i?.phase === 'alerte' && !state.warned) { state.warned = true; alertSoon(); }
  if (i?.phase === 'fini') { alertEnd(state.label); state = null; kvSet('rest', null).catch(() => {}); clearInterval(iv); iv = null; }
  drawBar(i);
  for (const fn of subs) fn(state ? i : (i?.phase === 'fini' ? i : null));
}

// ---------- Petite barre hors de l'onglet Chrono ----------
function drawBar(i) {
  const show = state && i && !location.hash.startsWith('#chrono');
  if (!show) { bar?.remove(); bar = null; return; }
  if (!bar) {
    bar = h(`<div class="timer" role="timer"><a class="grow" href="#chrono" style="color:inherit;text-decoration:none">
      <small style="color:inherit;opacity:.75" id="tl">Repos</small><div class="big num" id="tt"></div></a>
      <button class="small" id="m15">−15</button><button class="small" id="p15">+15</button><button class="small" id="sk">Passer</button></div>`);
    bar.querySelector('#m15').onclick = () => adjustRest(-15);
    bar.querySelector('#p15').onclick = () => adjustRest(15);
    bar.querySelector('#sk').onclick = stopRest;
    document.body.append(bar);
  }
  bar.classList.toggle('alerte', i.phase === 'alerte');
  bar.querySelector('#tt').textContent = fmtClock(i.left);
  bar.querySelector('#tl').textContent = i.label !== 'Repos' ? `${i.label} — tiens bon !` : i.phase === 'alerte' ? 'Plus que 15 s — prépare-toi' : 'Repos';
}
addEventListener('hashchange', () => drawBar(info()));

// ---------- Sons et vibrations ----------
let ctx = null;
// Les navigateurs (iPhone surtout) n'autorisent le son qu'après un toucher : on le prépare au premier.
addEventListener('pointerdown', () => {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* pas de son */ }
}, { capture: true });

function beep(freq, startIn, dur) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + startIn;
  o.type = 'sine'; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.05);
}
const vibrate = p => { try { navigator.vibrate?.(p); } catch { /* */ } };

function alertSoon() {
  beep(880, 0, 0.18); beep(880, 0.28, 0.18);
  vibrate([150, 100, 150]);
}
function alertEnd(label = 'Repos') {
  beep(660, 0, 0.15); beep(880, 0.2, 0.15); beep(1320, 0.4, 0.4);
  vibrate([300, 120, 300, 120, 500]);
  toast(label === 'Repos' ? 'C\'est reparti ! Série suivante 💪' : 'Temps ! Série terminée 💪');
}

// Reprendre un repos en cours après un rechargement de l'appli.
kvGet('rest').then(s => { if (s && s.end > Date.now()) { state = s; run(); } }).catch(() => {});
