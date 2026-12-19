// Poids (courbe) et photos du corps (comparaison avant / après).
import { h, esc, toast, sheet, fmt, fmtDate, confirmBox, lineChart, resizeImage } from '../ui.js';
import { parseDay } from '../calc.js';
import { all, put, del, uid } from '../store.js';
import { today, getProfile, setProfile } from '../state.js';

const ANGLES = [['face', 'Face'], ['profil', 'Profil'], ['dos', 'Dos']];
const urls = [];
const url = blob => { const u = URL.createObjectURL(blob); urls.push(u); return u; };
const short = k => fmtDate(parseDay(k), { day: 'numeric', month: 'short' });

export async function render(root) {
  while (urls.length) URL.revokeObjectURL(urls.pop());
  const weights = (await all('weights')).sort((a, b) => a.day.localeCompare(b.day));
  const photos = (await all('photos')).sort((a, b) => b.day.localeCompare(a.day));
  const days = [...new Set(photos.map(p => p.day))];
  const last = weights[weights.length - 1];
  const first = weights[0];
  const el = h(`<div>
    <h1>Corps</h1>
    <div class="card">
      <div class="row"><div class="grow"><div class="big num">${last ? fmt(last.kg, 1) : '–'} <small style="font-size:16px">kg</small></div>
      <small>${last ? (weights.length > 1 ? `${last.kg - first.kg >= 0 ? '+' : ''}${fmt(last.kg - first.kg, 1)} kg depuis le ${short(first.day)}` : `le ${short(last.day)}`) : 'Aucune pesée'}</small></div>
      <button class="primary" id="addw">Me peser</button></div>
      <div id="wc" style="margin-top:12px"></div>
      ${weights.length ? `<details><summary class="mute" style="cursor:pointer;padding:8px 0">Historique des pesées</summary><ul class="list">${weights.slice().reverse().map(w => `<li><span class="grow">${esc(short(w.day))}</span><b class="num">${fmt(w.kg, 1)} kg</b><button class="ghost small" data-delw="${w.id}" aria-label="Supprimer">✕</button></li>`).join('')}</ul></details>` : ''}
    </div>
    <h2>Photos</h2>
    <div class="card">
      <p class="mute">Prends les photos dans les mêmes conditions (lumière, heure, distance) pour bien voir les changements. Elles restent uniquement sur ton téléphone.</p>
      <div class="grid3">${ANGLES.map(([k, l]) => `<label class="btn" style="margin:0;color:var(--ink)">+ ${l}<input type="file" accept="image/*" capture="environment" data-angle="${k}" class="hidden"></label>`).join('')}</div>
    </div>
    ${days.length >= 2 ? '<button class="primary block" id="cmp" style="margin-bottom:12px">Comparer deux dates</button>' : ''}
    <div id="gal"></div>
  </div>`);
  root.append(el);
  if (weights.length) lineChart(el.querySelector('#wc'), weights.map(w => ({ label: short(w.day), y: w.kg })), 'kg');

  el.querySelector('#addw').onclick = () => weightSheet(last?.kg, () => { root.replaceChildren(); render(root); });
  el.querySelectorAll('[data-delw]').forEach(b => b.onclick = async () => {
    if (await confirmBox('Supprimer cette pesée ?', 'Supprimer', true)) { await del('weights', b.dataset.delw); root.replaceChildren(); render(root); }
  });

  el.querySelectorAll('input[data-angle]').forEach(inp => inp.onchange = async () => {
    const f = inp.files[0];
    inp.value = '';
    if (!f) return;
    try {
      const { blob, w, h: hh } = await resizeImage(f, 1200, 0.8);
      await put('photos', { id: uid(), day: today(), angle: inp.dataset.angle, blob, w, h: hh, t: Date.now() });
      toast('Photo enregistrée');
      root.replaceChildren(); render(root);
    } catch { toast("Impossible de lire cette image"); }
  });

  const gal = el.querySelector('#gal');
  gal.innerHTML = days.map(d => `<div class="card"><div class="row"><h3 class="grow">${esc(fmtDate(parseDay(d)))}</h3><small class="num">${weightAt(weights, d) ? fmt(weightAt(weights, d).kg, 1) + ' kg' : ''}</small></div>
    <div class="photos">${photos.filter(p => p.day === d).map(p => `<button class="ghost" style="padding:0;min-height:0" data-ph="${p.id}" aria-label="Voir la photo ${esc(p.angle)}"><img alt="${esc(p.angle)}" data-src="${p.id}"></button>`).join('')}</div></div>`).join('')
    || '<p class="empty">Pas encore de photo.</p>';
  gal.querySelectorAll('img[data-src]').forEach(img => { img.src = url(photos.find(p => p.id === img.dataset.src).blob); });
  gal.querySelectorAll('[data-ph]').forEach(b => b.onclick = () => photoSheet(photos.find(p => p.id === b.dataset.ph), () => { root.replaceChildren(); render(root); }));
  el.querySelector('#cmp')?.addEventListener('click', () => compareSheet(photos, days, weights));
}

export function weightAt(weights, day) {
  let best = null;
  for (const w of weights) if (!best || Math.abs(parseDay(w.day) - parseDay(day)) < Math.abs(parseDay(best.day) - parseDay(day))) best = w;
  return best;
}

function weightSheet(prev, done) {
  const el = h(`<div><h2 style="margin-top:0">Nouvelle pesée</h2>
    <div class="field"><label for="kg">Poids (kg)</label><input id="kg" type="number" inputmode="decimal" step="0.1" min="30" max="300" value="${prev ?? ''}"></div>
    <div class="field"><label for="wd">Date</label><input id="wd" type="date" value="${today()}" max="${today()}"></div>
    <button class="primary block" id="ok">Enregistrer</button></div>`);
  const close = sheet(el);
  el.querySelector('#ok').onclick = async () => {
    const kg = +el.querySelector('#kg').value, day = el.querySelector('#wd').value || today();
    if (!(kg >= 30 && kg <= 300)) { toast('Poids invalide'); return; }
    const existing = (await all('weights')).find(w => w.day === day);
    await put('weights', { id: existing?.id || uid(), day, kg });
    const latest = (await all('weights')).sort((a, b) => b.day.localeCompare(a.day))[0];
    const p = await getProfile();
    if (latest) { p.weightKg = latest.kg; await setProfile(p); }
    toast('Pesée enregistrée'); close(); done();
  };
}

function photoSheet(p, done) {
  const el = h(`<div><img alt="" style="width:100%;border-radius:12px" src="${url(p.blob)}">
    <p class="mute">${esc(ANGLES.find(a => a[0] === p.angle)?.[1] || '')} · ${esc(fmtDate(parseDay(p.day)))}</p>
    <button class="danger block" id="rm">Supprimer la photo</button></div>`);
  const close = sheet(el);
  el.querySelector('#rm').onclick = async () => {
    if (await confirmBox('Supprimer cette photo ?', 'Supprimer', true)) { await del('photos', p.id); close(); done(); }
  };
}

function compareSheet(photos, days, weights) {
  const opts = sel => days.map(d => `<option value="${d}"${d === sel ? ' selected' : ''}>${esc(short(d))}</option>`).join('');
  const el = h(`<div><h2 style="margin-top:0">Avant / après</h2>
    <div class="grid2"><select id="a" aria-label="Date avant">${opts(days[days.length - 1])}</select><select id="b" aria-label="Date après">${opts(days[0])}</select></div>
    <div class="seg" role="group" style="margin:10px 0">${ANGLES.map(([k, l], i) => `<button data-an="${k}" aria-pressed="${i === 0}">${l}</button>`).join('')}</div>
    <div class="compare" id="cv"></div></div>`);
  sheet(el);
  let angle = 'face';
  const draw = () => {
    const col = d => {
      const p = photos.find(x => x.day === d && x.angle === angle);
      const w = weightAt(weights, d);
      return `<div>${p ? `<img alt="" src="${url(p.blob)}">` : '<div class="empty" style="aspect-ratio:3/4">Pas de photo</div>'}<p class="num" style="text-align:center;margin-top:6px"><b>${esc(short(d))}</b>${w ? ` · ${fmt(w.kg, 1)} kg` : ''}</p></div>`;
    };
    el.querySelector('#cv').innerHTML = col(el.querySelector('#a').value) + col(el.querySelector('#b').value);
  };
  el.querySelector('#a').onchange = draw;
  el.querySelector('#b').onchange = draw;
  el.querySelectorAll('[data-an]').forEach(b => b.onclick = () => { angle = b.dataset.an; el.querySelectorAll('[data-an]').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
  draw();
}
