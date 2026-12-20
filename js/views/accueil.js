// Accueil : séance du jour, résumé repas, créatine, eau, remarque.
import { h, esc, fmt, pct, fmtDate } from '../ui.js';
import { remarks, weekStreak, streak, sumNutrients } from '../calc.js';
import { all, kvGet } from '../store.js';
import { today, getDay, mealsOf, targetsFor, recentDays, getPrograms, getProfile, sessionsOf } from '../state.js';
import { creatineWidget, waterWidget } from './repas.js';
import { startSession, weekday } from './seance.js';
import { santeCard, syncReminder } from './sante.js';

export async function render(root) {
  const k = today();
  const [profile, programs, cur, sessions, meals, t, d, days] = await Promise.all([
    getProfile(), getPrograms(), kvGet('current'), all('sessions'), mealsOf(k), targetsFor(k), getDay(k), all('days'),
  ]);
  const tot = sumNutrients(meals);
  const doneToday = sessions.filter(s => s.day === k);
  const todays = programs.filter(p => p.jours.includes(weekday()));
  const wk = weekStreak(sessions.map(s => s.day), k);
  const crStreak = streak(days.filter(x => x.creatine > 0).map(x => x.id), k);
  const rem = t ? remarks({ totals: tot, targets: t, hour: new Date().getHours(), trainedToday: doneToday.length > 0, recentDays: await recentDays(k), creatineTaken: d.creatine > 0 }) : [];

  let hero;
  if (cur) hero = `<h3>Séance en cours</h3><p>${esc(cur.nom)}</p><a class="btn primary" href="#seance">Reprendre</a>`;
  else if (doneToday.length) hero = `<h3>Séance faite ✓</h3><p>${esc(doneToday.map(s => `${s.nom} · ${s.minutes} min`).join(' — '))}</p><small>Bien joué. Pense à manger et à boire.</small>`;
  else if (todays.length) hero = `<small>Séance du jour</small><h2 style="margin:2px 0 4px">${esc(todays[0].nom)}</h2><p><small>${todays[0].items.length} exercices</small></p><button class="primary" id="go">Commencer</button>${todays.length > 1 ? ` <small>ou ${esc(todays.slice(1).map(p => p.nom).join(', '))} dans l'onglet Séance</small>` : ''}`;
  else if (programs.length) hero = `<small>Aujourd'hui</small><h2 style="margin:2px 0 4px">Repos</h2><p><small>Aucun programme prévu ce jour. Tu peux quand même t'entraîner.</small></p><a class="btn primary" href="#seance">Choisir une séance</a>`;
  else hero = `<h2 style="margin:0 0 6px">Bienvenue</h2><p>Crée ton premier programme d'entraînement pour voir ta séance du jour ici.</p><a class="btn primary" href="#seance">Créer un programme</a>`;

  const el = h(`<div>
    <p class="mute" style="margin:6px 0 0;text-transform:capitalize">${esc(fmtDate(new Date()))}</p>
    <h1>${wk ? `${wk} semaine${wk > 1 ? 's' : ''} d'affilée` : 'Prêt ?'}</h1>
    ${profile.weightKg ? '' : '<div class="remark">Commence par remplir ton <a href="#profil">profil</a> (taille, poids, âge, objectif) pour calculer tes objectifs.</div>'}
    <div class="card hero">${hero}</div>
    <div id="rap"></div>
    ${rem.slice(0, 2).map(r => `<div class="remark">${esc(r)}</div>`).join('')}
    <a href="#repas" class="card" style="display:block;color:inherit;text-decoration:none">
      <div class="row"><h3 class="grow">Repas du jour</h3><small>Voir ›</small></div>
      <div class="grid2" style="margin-top:6px">
        <div><div class="big num" style="font-size:26px">${fmt(tot.kcal)}</div><small>/ ${t ? fmt(t.kcal) : '–'} kcal</small><div class="bar" style="margin-top:6px"><i style="width:${pct(tot.kcal, t?.kcal)}%"></i></div></div>
        <div><div class="big num" style="font-size:26px">${fmt(tot.protein)}</div><small>/ ${t ? fmt(t.protein) : '–'} g protéines</small><div class="bar${t && tot.protein >= t.protein * 0.95 ? ' ok' : ''}" style="margin-top:6px"><i style="width:${pct(tot.protein, t?.protein)}%"></i></div></div>
      </div></a>
    <div class="grid2" id="w"></div>
    <div id="sa" style="margin-top:12px"></div>
    ${crStreak > 1 ? `<p class="mute" style="margin-top:10px">Créatine : ${crStreak} jours d'affilée.</p>` : ''}
  </div>`);
  root.append(el);
  const redraw = () => { root.replaceChildren(); render(root); };
  el.querySelector('#w').append(creatineWidget(d, t, redraw), waterWidget(d, t, redraw));
  const rp = await syncReminder(d, redraw);
  if (rp) el.querySelector('#rap').append(rp);
  const sc = await santeCard(d, t, redraw);
  if (sc) el.querySelector('#sa').append(sc);
  el.querySelector('#go')?.addEventListener('click', () => startSession(todays[0]));
}
