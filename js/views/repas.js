// Repas du jour (table Ciqual), repas habituels, totaux, remarques ; widgets créatine et eau.
import { h, esc, toast, sheet, fmt, pct, fmtDate, confirmBox, lineChart } from '../ui.js';
import { addDays, waterMl, foodUnit, foodPortions, parseDay, remarks, sumNutrients, mealHistory, historyAverages } from '../calc.js';
import { put, del, all, uid } from '../store.js';
import { loadFoods, searchFoods } from '../data.js';
import { today, getDay, saveDay, mealsOf, targetsFor, recentDays, sessionsOf } from '../state.js';

// Raccourcis de recherche : boissons et boulangerie.
const QUICK = [['brunch', '🍳 Petit-déj / brunch'], ['cafe', '☕ Café'], ['soda', '🥤 Soda'], ['biere', '🍺 Bière'], ['vin', '🍷 Vin'], ['cocktail', '🍹 Cocktail'], ['pates', '🍝 Pâtes'], ['riz', '🍚 Riz'], ['cereales', '🥣 Céréales'], ['fruit', '🍎 Fruit'], ['legume', '🥦 Légume'], ['complement sportif', '💪 Sport'], ['viande', '🥩 Viande'], ['poisson', '🐟 Poisson'], ['fromage', '🧀 Fromage'], ['yaourt', '🥛 Yaourt'], ['dessert lacte', '🍮 Dessert'], ['biscuit', '🍪 Biscuits'], ['chocolat', '🍫 Chocolat'], ['snack', '🍿 Snack'], ['sauce', '🥫 Sauce'], ['condiment', '🧂 Condiment'], ['soupe', '🍲 Soupe'], ['salade composee', '🥗 Salade composée'], ['fast food', '🍔 Fast-food'], ['monde', '🌍 Monde'], ['plat prepare', '🍱 Plat préparé'], ['pain', '🥖 Pain'], ['viennoiserie', '🥐 Viennoiserie']];
const SLOTS = [['petitdej', 'Petit-déjeuner'], ['dejeuner', 'Déjeuner'], ['collation', 'Collation'], ['diner', 'Dîner']];

let day = null;

export async function render(root, hash = '') {
  if (hash === 'repas-historique') return historyView(root);
  const m = hash.match(/^repas-(\d{4}-\d{2}-\d{2})$/);
  day = m && m[1] <= today() ? m[1] : today();
  const el = h('<div></div>');
  root.append(el);
  await draw(el);
}

function slotFor(date = new Date()) {
  const hr = date.getHours();
  return hr < 11 ? 'petitdej' : hr < 15 ? 'dejeuner' : hr < 18 ? 'collation' : 'diner';
}

async function draw(el) {
  const [meals, t, d] = await Promise.all([mealsOf(day), targetsFor(day), getDay(day)]);
  const tot = sumNutrients(meals);
  const isToday = day === today();
  const label = isToday ? "Aujourd'hui" : day === addDays(today(), -1) ? 'Hier' : fmtDate(parseDay(day));
  const macro = (name, v, tg, unit) => `<div><div class="row"><span class="grow">${name}</span><b class="num">${fmt(v)}</b><span class="mute">&nbsp;/ ${tg ? fmt(tg) : '–'} ${unit}</span></div><div class="bar${tg && v >= tg * 0.95 ? ' ok' : ''}"><i style="width:${pct(v, tg)}%"></i></div></div>`;
  let rem = [];
  if (isToday && t) {
    const trained = (await sessionsOf(day)).length > 0;
    rem = remarks({ totals: tot, targets: t, hour: new Date().getHours(), trainedToday: trained, recentDays: await recentDays(day), creatineTaken: d.creatine > 0 });
  }
  el.innerHTML = `
    <div class="row"><button class="ghost" id="prev" aria-label="Jour précédent">‹</button><h1 class="grow" style="text-align:center;margin:8px 0">${esc(label)}</h1><button class="ghost" id="next" aria-label="Jour suivant" ${isToday ? 'disabled' : ''}>›</button></div>
    <a class="btn block ghost" id="hist" href="#repas-historique" style="margin-bottom:12px">📅 Historique des repas</a>
    <div class="card">
      <div class="row" style="align-items:flex-end;margin-bottom:10px"><div class="grow"><div class="big num">${fmt(tot.kcal)}</div><small>kcal sur ${t ? fmt(t.kcal) : '–'}</small></div>
      ${t ? `<div style="text-align:right"><b class="num">${fmt(Math.max(0, t.kcal - tot.kcal))}</b><br><small>restantes</small></div>` : ''}</div>
      <div class="bar" style="margin-bottom:14px"><i style="width:${pct(tot.kcal, t?.kcal)}%"></i></div>
      <div style="display:grid;gap:10px">${macro('Protéines', tot.protein, t?.protein, 'g')}${macro('Glucides', tot.carbs, t?.carbs, 'g')}${macro('Lipides', tot.fat, t?.fat, 'g')}</div>
      ${t ? '' : '<p class="mute" style="margin-top:10px">Complète ton <a href="#profil">profil</a> pour avoir tes objectifs.</p>'}
    </div>
    ${rem.map(r => `<div class="remark">${esc(r)}</div>`).join('')}
    <div id="widgets" class="grid2"></div>
    ${SLOTS.map(([k, name]) => {
      const items = meals.filter(m => m.slot === k);
      const s = sumNutrients(items);
      return `<div class="card"><div class="row"><h3 class="grow">${name}</h3><small class="num">${items.length ? `${fmt(s.kcal)} kcal · ${fmt(s.protein)} g prot.` : ''}</small></div>
        <ul class="list">${items.map(m => `<li><div class="grow"><div>${esc(m.nom)}</div><small class="num">${fmt(m.grams)} ${m.unit === 'ml' ? 'ml' : 'g'} · ${fmt(m.grams * m.kcal100 / 100)} kcal · ${fmt(m.grams * m.prot100 / 100, 1)} g prot.</small></div><button class="ghost small" data-edit="${m.id}" aria-label="Modifier">✎</button></li>`).join('')}</ul>
        <div class="row" style="margin-top:6px"><button class="small grow" data-add="${k}">+ Ajouter</button>${items.length ? `<button class="small ghost" data-fav="${k}">★ Enregistrer</button>` : ''}</div></div>`;
    }).join('')}`;
  el.querySelector('#prev').onclick = () => { day = addDays(day, -1); draw(el); };
  el.querySelector('#next').onclick = () => { if (!isToday) { day = addDays(day, 1); draw(el); } };
  const w = el.querySelector('#widgets');
  w.append(creatineWidget(d, t, () => draw(el)), waterWidget(d, t, () => draw(el)));
  el.querySelectorAll('[data-add]').forEach(b => b.onclick = () => addSheet(b.dataset.add, () => draw(el)));
  el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => editSheet(meals.find(m => m.id === b.dataset.edit), () => draw(el)));
  el.querySelectorAll('[data-fav]').forEach(b => b.onclick = () => saveFav(meals.filter(m => m.slot === b.dataset.fav), SLOTS.find(s => s[0] === b.dataset.fav)[1]));
}

// ---------- Créatine et eau (réutilisés sur l'accueil) ----------
export function creatineWidget(d, t, onChange) {
  const dose = t?.creatine || 5;
  const el = h(`<div class="card" style="margin:0"><div class="row"><h3 class="grow">Créatine</h3><input type="checkbox" id="cr" aria-label="Créatine prise" ${d.creatine > 0 ? 'checked' : ''}></div>
    <div class="row"><input id="crg" type="number" inputmode="decimal" step="0.5" min="0" value="${d.creatine || dose}" style="width:80px" aria-label="Quantité de créatine en grammes"><span class="mute">g</span></div></div>`);
  const cb = el.querySelector('#cr'), g = el.querySelector('#crg');
  const save = async () => { d.creatine = cb.checked ? (+g.value || dose) : 0; await saveDay(d); onChange?.(); };
  cb.onchange = save;
  g.onchange = () => { if (+g.value > 0) cb.checked = true; save(); };
  return el;
}

export function waterWidget(d, t, onChange) {
  const tg = t?.water || 0;
  const el = h(`<div class="card" style="margin:0"><div class="row"><h3 class="grow">Eau</h3><small class="num">${fmt(d.water / 1000, 2)} / ${tg ? fmt(tg / 1000, 1) : '–'} L</small></div>
    <div class="bar${tg && d.water >= tg ? ' ok' : ''}" style="margin:6px 0 10px"><i style="width:${pct(d.water, tg)}%"></i></div>
    <div class="row" style="gap:6px"><button class="small grow" style="padding:6px 4px" data-ml="250">+25cl</button><button class="small grow" style="padding:6px 4px" data-ml="500">+50cl</button></div>
    <div class="row" style="gap:6px;margin-top:6px"><button class="small grow" style="padding:6px 4px" id="wother">Autre…</button><button class="small ghost" data-ml="-250" aria-label="Retirer 25 cl">−</button></div></div>`);
  const add = async ml => { d.water = Math.max(0, (d.water || 0) + ml); await saveDay(d); onChange?.(); };
  el.querySelectorAll('[data-ml]').forEach(b => b.onclick = () => add(+b.dataset.ml));
  el.querySelector('#wother').onclick = () => waterSheet(add);
  return el;
}

// Quantité d'eau libre : une gourde, une bouteille, un verre…
function waterSheet(add) {
  const UNITS = ['ml', 'cl', 'L'];
  let unit = 'cl';
  const el = h(`<div><h2 style="margin-top:0">Ajouter de l'eau</h2>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:12px" id="wq">
      ${[[330, '33 cl'], [750, '75 cl'], [1000, '1 L'], [1500, '1,5 L']].map(([ml, l]) => `<button class="small" data-q="${ml}">${l}</button>`).join('')}</div>
    <label><small>Ou ta quantité</small>
      <div class="row" style="gap:8px"><input id="wv" class="grow" type="text" inputmode="decimal" placeholder="ex. 60" autocomplete="off">
      <span class="row" style="gap:4px" id="wu">${UNITS.map(u => `<button class="small chip${u === unit ? ' on' : ''}" data-u="${u}" aria-pressed="${u === unit}">${u}</button>`).join('')}</span></div></label>
    <p class="mute" id="wm" style="min-height:1.3em;margin:8px 0"></p>
    <div class="grid2"><button id="wrm">Retirer</button><button class="primary" id="wadd">Ajouter</button></div></div>`);
  const close = sheet(el);
  const inp = el.querySelector('#wv'), msg = el.querySelector('#wm');
  const preview = () => { const ml = waterMl(inp.value, unit); msg.textContent = inp.value.trim() ? (ml ? `= ${fmt(ml)} ml` : 'Quantité non valide (5 L maximum)') : ''; };
  el.querySelectorAll('[data-u]').forEach(b => b.onclick = () => {
    unit = b.dataset.u;
    el.querySelectorAll('[data-u]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    preview();
  });
  inp.oninput = preview;
  const go = async sign => {
    const ml = waterMl(inp.value, unit);
    if (!ml) { msg.textContent = 'Indique une quantité (5 L maximum).'; inp.focus(); return; }
    close(); await add(sign * ml); toast(`${sign > 0 ? '+' : '−'}${fmt(ml)} ml d'eau`);
  };
  el.querySelectorAll('[data-q]').forEach(b => b.onclick = async () => { close(); await add(+b.dataset.q); toast(`+${b.textContent} d'eau`); });
  el.querySelector('#wadd').onclick = () => go(1);
  el.querySelector('#wrm').onclick = () => go(-1);
  inp.onkeydown = e => { if (e.key === 'Enter') go(1); };
  setTimeout(() => inp.focus({ preventScroll: true }), 50);
}

// ---------- Ajout d'aliments ----------

async function addSheet(slot, done) {
  const foods = await loadFoods();
  const favs = await all('favMeals');
  const el = h(`<div><h2 style="margin-top:0">Ajouter — ${esc(SLOTS.find(s => s[0] === slot)[1])}</h2>
    <input id="q" type="search" placeholder="Rechercher (riz, baguette, coca, café…)" autocomplete="off">
    <div class="chips" id="qk" style="margin-top:10px">${QUICK.map(([q, l]) => `<button type="button" data-q="${esc(q)}">${l}</button>`).join('')}</div>
    <div id="favs"></div><ul class="list" id="res"></ul></div>`);
  const close = sheet(el);
  const q = el.querySelector('#q'), res = el.querySelector('#res'), fv = el.querySelector('#favs');
  fv.innerHTML = favs.length ? `<h3 style="margin-top:14px">Repas habituels</h3><ul class="list">${favs.map(f => `<li><button class="item" data-fav="${f.id}"><div><div>★ ${esc(f.nom)}</div><small class="num">${fmt(sumNutrients(f.items).kcal)} kcal · ${fmt(sumNutrients(f.items).protein)} g prot.</small></div></button><button class="ghost small" data-delfav="${f.id}" aria-label="Supprimer">✕</button></li>`).join('')}</ul>` : '';
  fv.querySelectorAll('[data-fav]').forEach(b => b.onclick = async () => {
    const f = favs.find(x => x.id === b.dataset.fav);
    const t0 = Date.now();
    for (const [i, it] of f.items.entries()) await put('meals', { ...it, id: uid(), day, slot, t: t0 + i });
    toast(`${f.nom} ajouté`); close(); done();
  });
  fv.querySelectorAll('[data-delfav]').forEach(b => b.onclick = async () => {
    if (await confirmBox('Supprimer ce repas habituel ?', 'Supprimer', true)) { await del('favMeals', b.dataset.delfav); close(); addSheet(slot, done); }
  });
  el.querySelectorAll('#qk [data-q]').forEach(b => b.onclick = () => { q.value = b.dataset.q; q.oninput(); });
  q.oninput = () => {
    const hits = searchFoods(foods, q.value, 100);
    fv.classList.toggle('hidden', !!q.value.trim());
    el.querySelector('#qk').classList.toggle('hidden', !!q.value.trim());
    res.innerHTML = hits.map(f => `<li><button class="item" data-id="${f.id}"><div><div>${esc(f.nom)}</div><small class="num">${f.kcal} kcal · ${fmt(f.p, 1)} g prot. / 100 ${foodUnit(f)}</small></div></button></li>`).join('')
      || (q.value.trim() ? '<li class="empty">Aucun aliment trouvé. Essaie un autre mot.</li>' : '');
    res.querySelectorAll('[data-id]').forEach(b => b.onclick = () => qtySheet(foods.find(f => f.id === +b.dataset.id), slot, () => { close(); done(); }));
  };
}

function qtySheet(food, slot, done, existing) {
  const ports = foodPortions(food);
  const u = foodUnit(food);
  const el = h(`<div><h2 style="margin-top:0">${esc(food.nom)}</h2>
    <p class="mute num">Pour 100 ${u} : ${fmt(food.kcal100 ?? food.kcal)} kcal · ${fmt(food.prot100 ?? food.p, 1)} g prot. · ${fmt(food.carb100 ?? food.g, 1)} g gluc. · ${fmt(food.fat100 ?? food.l, 1)} g lip.</p>
    <div class="field"><label for="gr">Quantité (${u})</label><input id="gr" type="number" inputmode="decimal" min="1" value="${existing?.grams ?? ports[0][0]}"></div>
    <div class="chips" style="margin-bottom:12px">${ports.map(([g, l]) => `<button type="button" data-g="${g}">${esc(l)}</button>`).join('')}</div>
    <p id="pv" class="num"></p>
    <div class="grid2">${existing ? '<button class="danger" id="rm">Supprimer</button>' : '<span></span>'}<button class="primary" id="ok">${existing ? 'Enregistrer' : 'Ajouter'}</button></div></div>`);
  const close = sheet(el);
  const gr = el.querySelector('#gr'), pv = el.querySelector('#pv');
  const k = food.kcal100 ?? food.kcal, p = food.prot100 ?? food.p;
  const upd = () => { const g = +gr.value || 0; pv.textContent = `${fmt(g * k / 100)} kcal · ${fmt(g * p / 100, 1)} g de protéines`; };
  gr.oninput = upd; upd();
  el.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { gr.value = b.dataset.g; upd(); });
  el.querySelector('#ok').onclick = async () => {
    const g = +gr.value;
    if (!(g > 0)) { toast('Indique une quantité'); return; }
    const row = existing ? { ...existing, grams: g } : {
      id: uid(), day, slot, t: Date.now(), foodId: food.id, nom: food.nom, grams: g,
      kcal100: food.kcal, prot100: food.p, carb100: food.g, fat100: food.l, ...(u === 'ml' ? { unit: 'ml' } : {}),
    };
    await put('meals', row); close(); done();
  };
  el.querySelector('#rm')?.addEventListener('click', async () => { await del('meals', existing.id); close(); done(); });
}

// Modifier : on retrouve l'aliment pour proposer ses portions et son unité.
async function editSheet(meal, done) {
  const f = (await loadFoods()).find(x => x.id === meal.foodId);
  qtySheet({ ...meal, u: meal.unit === 'ml' ? 'ml' : f?.u, po: f?.po }, meal.slot, done, meal);
}

async function saveFav(items, slotName) {
  const el = h(`<div><h2 style="margin-top:0">Enregistrer comme repas habituel</h2>
    <div class="field"><label for="fn">Nom</label><input id="fn" value="${esc(slotName)} habituel"></div>
    <p class="mute">${items.map(i => esc(i.nom) + ' (' + fmt(i.grams) + (i.unit === 'ml' ? ' ml' : ' g') + ')').join(', ')}</p>
    <button class="primary block" id="ok">Enregistrer</button></div>`);
  const close = sheet(el);
  el.querySelector('#ok').onclick = async () => {
    const nom = el.querySelector('#fn').value.trim() || slotName;
    await put('favMeals', { id: uid(), nom, items: items.map(({ foodId, nom, grams, kcal100, prot100, carb100, fat100, unit }) => ({ foodId, nom, grams, kcal100, prot100, carb100, fat100, ...(unit ? { unit } : {}) })) });
    toast('Repas habituel enregistré'); close();
  };
}

export { slotFor };

// ---------- Historique ----------
const PERIODS = [[7, '7 jours'], [30, '30 jours'], [Infinity, 'Tout']];
let period = 7;

async function historyView(root) {
  const k = today();
  const meals = await all('meals');
  const rows = mealHistory(meals, k, period);
  const tgs = await Promise.all(rows.map(r => targetsFor(r.day)));
  const avg = historyAverages(rows);
  const tAvg = tgs.filter(Boolean);
  const avgT = tAvg.length ? { kcal: Math.round(tAvg.reduce((n, t) => n + t.kcal, 0) / tAvg.length), protein: Math.round(tAvg.reduce((n, t) => n + t.protein, 0) / tAvg.length) } : null;
  const label = d => d === k ? "Aujourd'hui" : d === addDays(k, -1) ? 'Hier' : fmtDate(parseDay(d), { weekday: 'long', day: 'numeric', month: 'long' });
  const el = h(`<div>
    <a class="btn small ghost" href="#repas">‹ Repas</a>
    <h1 style="margin-top:12px">Historique des repas</h1>
    <div class="chips" id="per" style="margin-bottom:12px">${PERIODS.map(([n, l]) => `<button data-n="${n}" aria-pressed="${n === period}">${l}</button>`).join('')}</div>
    ${rows.length ? `
    <div class="card">
      <small>Moyenne par jour noté (${avg.days} jour${avg.days > 1 ? 's' : ''})</small>
      <div class="grid2" style="margin-top:6px">
        <div><div class="big num" style="font-size:26px">${fmt(avg.kcal)}</div><small>kcal${avgT ? ` / ${fmt(avgT.kcal)}` : ''}</small><div class="bar" style="margin-top:6px"><i style="width:${pct(avg.kcal, avgT?.kcal)}%"></i></div></div>
        <div><div class="big num" style="font-size:26px">${fmt(avg.protein)}</div><small>g protéines${avgT ? ` / ${fmt(avgT.protein)}` : ''}</small><div class="bar${avgT && avg.protein >= avgT.protein * 0.95 ? ' ok' : ''}" style="margin-top:6px"><i style="width:${pct(avg.protein, avgT?.protein)}%"></i></div></div>
      </div>
    </div>
    <div class="card"><small>Calories par jour</small><div id="ch" class="chart"></div></div>
    <div id="days">${rows.map((r, i) => {
      const t = tgs[i];
      return `<a class="card day" href="#repas-${r.day}" style="display:block;color:inherit;text-decoration:none">
        <div class="row"><h3 class="grow" style="text-transform:capitalize">${esc(label(r.day))}</h3><small>Voir ›</small></div>
        <div class="row" style="margin:4px 0 6px"><b class="num grow">${fmt(r.kcal)} kcal</b><small class="num">${t ? `/ ${fmt(t.kcal)}` : ''}</small></div>
        <div class="bar"><i style="width:${pct(r.kcal, t?.kcal)}%"></i></div>
        <small class="num" style="display:block;margin-top:6px">Protéines ${fmt(r.protein)}${t ? ` / ${fmt(t.protein)}` : ''} g · Glucides ${fmt(r.carbs)} g · Lipides ${fmt(r.fat)} g</small>
        <small class="mute" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${r.count} aliment${r.count > 1 ? 's' : ''} : ${esc(r.noms.join(', '))}</small>
      </a>`;
    }).join('')}</div>`
    : '<p class="empty">Aucun repas noté sur cette période.</p>'}
  </div>`);
  root.append(el);
  el.querySelectorAll('#per button').forEach(b => b.onclick = () => { period = +b.dataset.n; root.replaceChildren(); historyView(root); });
  const ch = el.querySelector('#ch');
  if (ch) lineChart(ch, rows.slice().reverse().map(r => ({ label: fmtDate(parseDay(r.day), { day: 'numeric', month: 'short' }), y: r.kcal })), 'kcal');
}
