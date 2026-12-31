// Bibliothèque d'exercices : recherche, filtres, fiche avec animation.
import { h, esc, sheet, toast, confirmBox, resizeImage } from '../ui.js';
import { makeCustomExercise, EQUIPS, MUSCLE_LIST } from '../calc.js';
import { kvGet, kvSet, uid } from '../store.js';
import { loadExercises, filterExercises } from '../data.js';

const EQUIP = EQUIPS;
const MUSCLES = MUSCLE_LIST;
const PERSO = '__perso';
const PAGE = 40;

export const imgSrc = (e, i = 0) => e.photo || `img/ex/${encodeURIComponent(e.imgId || e.id)}/${i}.webp`;
export const hasImg = e => !!(e && (e.img || e.photo));

export async function render(root) {
  root.append(h('<div class="row"><a href="#seance" class="btn ghost" aria-label="Retour">‹ Séance</a></div>'));
  const box = h('<div></div>');
  root.append(box);
  const lib = await library(box, { onPick: e => openExercise(e, [], { onChange: lib.reload }) });
}

// Liste filtrable. onPick(ex) est appelé au toucher d'un exercice.
export async function library(box, { onPick, onCreate, title = 'Exercices' }) {
  let list = await loadExercises();
  const st = { q: '', equip: '', muscle: '', n: PAGE };
  box.innerHTML = `<h1>${esc(title)}</h1>
    <input type="search" id="xq" placeholder="Rechercher (squat, curl, développé…)" autocomplete="off" style="margin-bottom:10px">
    <button class="block ghost" id="xnew" style="margin-bottom:10px">+ Créer mon exercice</button>
    <div class="chips" id="xe" style="margin-bottom:6px"><button aria-pressed="true" data-v="">Tout matériel</button><button aria-pressed="false" data-v="${PERSO}">★ Mes exercices</button>${EQUIP.map(e => `<button aria-pressed="false" data-v="${esc(e)}">${esc(e)}</button>`).join('')}</div>
    <div class="chips" id="xm" style="margin-bottom:10px"><button aria-pressed="true" data-v="">Tous muscles</button>${MUSCLES.map(m => `<button aria-pressed="false" data-v="${esc(m)}">${esc(m)}</button>`).join('')}</div>
    <small id="xc"></small><ul class="list" id="xl"></ul><button id="xmore" class="block hidden" style="margin-top:8px">Voir plus</button>`;
  const ul = box.querySelector('#xl'), more = box.querySelector('#xmore'), count = box.querySelector('#xc');
  let hits = [];
  const draw = (reset = true) => {
    if (reset) {
      hits = st.equip === PERSO ? filterExercises(list.filter(e => e.perso), { ...st, equip: '' }) : filterExercises(list, st);
      st.n = PAGE;
    }
    count.textContent = `${hits.length} exercice${hits.length > 1 ? 's' : ''}`;
    ul.innerHTML = hits.slice(0, st.n).map(e => `<li><button class="item" data-id="${esc(e.id)}">
      ${hasImg(e) ? `<img class="thumb" loading="lazy" alt="" src="${esc(imgSrc(e))}">` : '<span class="thumb none" aria-hidden="true">🏋️</span>'}
      <div><div>${esc(e.nom)}${e.perso ? ' <small style="color:var(--acc)">★ perso</small>' : ''}</div><small>${esc(e.equip)} · ${esc(e.muscles.join(', '))}</small></div></button></li>`).join('')
      || `<li class="empty">Aucun exercice ne correspond.${st.q.trim() ? `<br><button class="primary" id="xnew2" style="margin-top:10px">Créer « ${esc(st.q.trim())} »</button>` : ''}</li>`;
    ul.querySelector('#xnew2')?.addEventListener('click', () => create(st.q.trim()));
    more.classList.toggle('hidden', hits.length <= st.n);
  };
  ul.addEventListener('click', ev => {
    const b = ev.target.closest('[data-id]');
    if (b) onPick(list.find(e => e.id === b.dataset.id));
  });
  more.onclick = () => { st.n += PAGE; draw(false); };
  const reload = async () => { list = await loadExercises(); draw(); };
  const create = async nom => {
    const e = await customSheet({ nom });
    if (!e) return;
    await reload();
    if (onCreate) onCreate(e); else onPick(e);
  };
  box.querySelector('#xnew').onclick = () => create('');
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
  return { reload };
}

// Fiche d'un exercice. actions : [{label, primary, onClick(close)}]
export function openExercise(e, actions = [], { onChange } = {}) {
  const el = h(`<div>
    ${e.photo ? `<div class="anim"><img alt="Photo de l'exercice" src="${esc(e.photo)}"></div>` : ''}
    ${e.img ? `<div class="anim">${Array.from({ length: e.img }, (_, i) => `<img alt="${i ? 'Position finale' : 'Position de départ'}" src="${imgSrc(e, i)}">`).join('')}</div>` : ''}
    <h2>${esc(e.nom)}</h2>
    <div>${[e.equip, e.perso ? '★ mon exercice' : e.niveau, e.cat].map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
    <p style="margin-top:8px"><b>Muscles :</b> ${esc(e.muscles.join(', ') || '–')}${e.muscles2.length ? ` <span class="mute">(+ ${esc(e.muscles2.join(', '))})</span>` : ''}</p>
    <ol class="steps">${e.etapes.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <div class="grid2" id="acts"></div></div>`);
  const close = sheet(el);
  const acts = el.querySelector('#acts');
  if (e.perso && onChange) actions = [...actions,
    { label: 'Modifier', onClick: async c => { c(); if (await customSheet(e)) onChange(); } },
    { label: 'Supprimer', onClick: async c => {
      if (!await confirmBox(`Supprimer « ${e.nom} » de tes exercices ? Tes séances passées restent dans l'historique.`, 'Supprimer', true)) return;
      await kvSet('customEx', (await kvGet('customEx', [])).filter(x => x.id !== e.id));
      c(); toast('Exercice supprimé'); onChange();
    } }];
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
    library(box, {
      title: 'Ajouter un exercice',
      onPick: e => openExercise(e, [{ label: 'Ajouter', primary: true, onClick: c => { picked = e; c(); close(); } }]),
      onCreate: e => { picked = e; close(); }, // un exercice tout juste créé est ajouté directement
    });
  });
}

// Formulaire « Créer mon exercice » (ou modifier un exercice perso). Renvoie l'exercice enregistré ou null.
export function customSheet(prev = {}) {
  return new Promise(res => {
    let photo = prev.photo || null, saved = null;
    const editing = !!prev.id;
    const opt = (list, v) => list.map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('');
    const el = h(`<div><h2 style="margin-top:0">${editing ? 'Modifier mon exercice' : 'Créer mon exercice'}</h2>
      <div class="field"><label for="cn">Nom</label><input id="cn" autocomplete="off" placeholder="Ex. : Presse à cuisses Technogym" value="${esc(prev.nom || '')}"></div>
      <div class="grid2">
        <div class="field"><label for="ce">Matériel</label><select id="ce">${opt(EQUIPS, prev.equip || 'machine')}</select></div>
        <div class="field"><label for="cm">Muscle principal</label><select id="cm"><option value="">–</option>${opt(MUSCLE_LIST, prev.muscles?.[0] || '')}</select></div>
      </div>
      <label class="row" style="gap:10px;margin:4px 0 12px"><input type="checkbox" id="cc"${prev.cat === 'cardio' ? ' checked' : ''}> <span>Cardio (durée et distance au lieu de séries)</span></label>
      <label class="row" style="gap:10px;margin:4px 0 12px"><input type="checkbox" id="ctm"${prev.temps ? ' checked' : ''}> <span>En secondes (gainage, isométrie, étirement tenu)</span></label>
      <div class="field"><label for="ct">Notes / réglages (facultatif)</label><textarea id="ct" rows="3" style="width:100%" placeholder="Une étape ou un réglage par ligne (ex. : siège cran 4)">${esc((prev.etapes || []).join('\n'))}</textarea></div>
      <div class="field"><label>Photo (facultatif)</label>
        <div class="row" style="gap:10px"><img id="cp" class="thumb${photo ? '' : ' hidden'}" alt="" src="${esc(photo || '')}" style="width:72px;height:54px">
        <label class="btn small" style="margin:0">📷 ${photo ? 'Changer' : 'Prendre une photo'}<input id="cf" type="file" accept="image/*" capture="environment" class="hidden"></label>
        <button class="ghost small${photo ? '' : ' hidden'}" id="cx">Retirer</button></div></div>
      <button class="primary block" id="cs">${editing ? 'Enregistrer' : 'Créer l\'exercice'}</button></div>`);
    const close = sheet(el, { onClose: () => res(saved) });
    const img = el.querySelector('#cp'), rm = el.querySelector('#cx');
    el.querySelector('#cf').onchange = async ev => {
      const f = ev.target.files[0];
      if (!f) return;
      try {
        const { blob } = await resizeImage(f, 600, 0.75);
        photo = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
        img.src = photo; img.classList.remove('hidden'); rm.classList.remove('hidden');
      } catch { toast('Photo illisible'); }
    };
    rm.onclick = () => { photo = null; img.classList.add('hidden'); rm.classList.add('hidden'); };
    el.querySelector('#cs').onclick = async () => {
      const e = makeCustomExercise({
        nom: el.querySelector('#cn').value, equip: el.querySelector('#ce').value, muscle: el.querySelector('#cm').value,
        cardio: el.querySelector('#cc').checked, temps: el.querySelector('#ctm').checked, notes: el.querySelector('#ct').value, photo,
      }, prev.id || `perso_${uid()}`);
      if (!e) { toast('Donne un nom à ton exercice'); el.querySelector('#cn').focus(); return; }
      const list = await kvGet('customEx', []);
      const i = list.findIndex(x => x.id === e.id);
      if (i >= 0) list[i] = e; else list.push(e);
      await kvSet('customEx', list);
      saved = e;
      toast(editing ? 'Exercice modifié' : 'Exercice créé');
      close();
    };
  });
}
