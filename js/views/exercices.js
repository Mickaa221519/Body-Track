// Bibliothèque d'exercices : recherche, filtres, fiche avec animation.
import { h, esc, sheet } from '../ui.js';
import { loadExercises, filterExercises } from '../data.js';

const EQUIP = ['barre', 'haltères', 'poulie', 'machine', 'poids du corps', 'kettlebell', 'barre EZ', 'élastiques', 'médecine-ball', 'swiss-ball', 'rouleau', 'autre'];
const MUSCLES = ['pectoraux', 'dorsaux', 'milieu du dos', 'bas du dos', 'épaules', 'trapèzes', 'biceps', 'triceps', 'avant-bras', 'abdominaux', 'quadriceps', 'ischio-jambiers', 'fessiers', 'mollets', 'adducteurs', 'abducteurs', 'cou'];
const PAGE = 40;

export const imgSrc = (e, i = 0) => `img/ex/${encodeURIComponent(e.id)}/${i}.webp`;

export async function render(root) {
  root.append(h('<div class="row"><a href="#seance" class="btn ghost" aria-label="Retour">‹ Séance</a></div>'));
  const box = h('<div></div>');
  root.append(box);
  await library(box, { onPick: e => openExercise(e) });
}

// Liste filtrable. onPick(ex) est appelé au toucher d'un exercice.
export async function library(box, { onPick, title = 'Exercices' }) {
  const list = await loadExercises();
  const st = { q: '', equip: '', muscle: '', n: PAGE };
  box.innerHTML = `<h1>${esc(title)}</h1>
    <input type="search" id="xq" placeholder="Rechercher (squat, curl, développé…)" autocomplete="off" style="margin-bottom:10px">
    <div class="chips" id="xe" style="margin-bottom:6px"><button aria-pressed="true" data-v="">Tout matériel</button>${EQUIP.map(e => `<button aria-pressed="false" data-v="${esc(e)}">${esc(e)}</button>`).join('')}</div>
    <div class="chips" id="xm" style="margin-bottom:10px"><button aria-pressed="true" data-v="">Tous muscles</button>${MUSCLES.map(m => `<button aria-pressed="false" data-v="${esc(m)}">${esc(m)}</button>`).join('')}</div>
    <small id="xc"></small><ul class="list" id="xl"></ul><button id="xmore" class="block hidden" style="margin-top:8px">Voir plus</button>`;
  const ul = box.querySelector('#xl'), more = box.querySelector('#xmore'), count = box.querySelector('#xc');
  let hits = [];
  const draw = (reset = true) => {
    if (reset) { hits = filterExercises(list, st); st.n = PAGE; }
    count.textContent = `${hits.length} exercice${hits.length > 1 ? 's' : ''}`;
    ul.innerHTML = hits.slice(0, st.n).map(e => `<li><button class="item" data-id="${esc(e.id)}">
      ${e.img ? `<img class="thumb" loading="lazy" alt="" src="${imgSrc(e)}">` : '<span class="thumb"></span>'}
      <div><div>${esc(e.nom)}</div><small>${esc(e.equip)} · ${esc(e.muscles.join(', '))}</small></div></button></li>`).join('')
      || '<li class="empty">Aucun exercice ne correspond.</li>';
    more.classList.toggle('hidden', hits.length <= st.n);
  };
  ul.addEventListener('click', ev => {
    const b = ev.target.closest('[data-id]');
    if (b) onPick(list.find(e => e.id === b.dataset.id));
  });
  more.onclick = () => { st.n += PAGE; draw(false); };
  let tmr;
  box.querySelector('#xq').oninput = ev => { clearTimeout(tmr); tmr = setTimeout(() => { st.q = ev.target.value; draw(); }, 120); };
  for (const [id, key] of [['#xe', 'equip'], ['#xm', 'muscle']]) {
    const c = box.querySelector(id);
    c.onclick = ev => {
      const b = ev.target.closest('button');
      if (!b) return;
      st[key] = b.dataset.v;
      c.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      draw();
    };
  }
  draw();
}

// Fiche d'un exercice. actions : [{label, primary, onClick(close)}]
export function openExercise(e, actions = []) {
  const el = h(`<div>
    ${e.img ? `<div class="anim">${Array.from({ length: e.img }, (_, i) => `<img alt="${i ? 'Position finale' : 'Position de départ'}" src="${imgSrc(e, i)}">`).join('')}</div>` : ''}
    <h2>${esc(e.nom)}</h2>
    <div>${[e.equip, e.niveau, e.cat].map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
    <p style="margin-top:8px"><b>Muscles :</b> ${esc(e.muscles.join(', '))}${e.muscles2.length ? ` <span class="mute">(+ ${esc(e.muscles2.join(', '))})</span>` : ''}</p>
    <ol class="steps">${e.etapes.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <div class="grid2" id="acts"></div></div>`);
  const close = sheet(el);
  const acts = el.querySelector('#acts');
  if (!actions.length) acts.classList.add('hidden');
  for (const a of actions) {
    const b = h(`<button class="${a.primary ? 'primary' : ''}">${esc(a.label)}</button>`);
    b.onclick = () => a.onClick(close);
    acts.append(b);
  }
  return close;
}

// Choisir un exercice dans un panneau. Renvoie l'exercice ou null.
export function pickExercise() {
  return new Promise(res => {
    const box = h('<div></div>');
    let picked = null;
    const close = sheet(box, { onClose: () => res(picked) });
    library(box, { title: 'Ajouter un exercice', onPick: e => openExercise(e, [{ label: 'Ajouter', primary: true, onClick: c => { picked = e; c(); close(); } }]) });
  });
}
