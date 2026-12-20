// Accès métier aux données : profil, journée, repas, séances.
import { all, get, put, kvGet, kvSet } from './store.js';
import { dayKey, targets, sumNutrients, addDays } from './calc.js';

export const today = () => dayKey(new Date());

export const getProfile = () => kvGet('profile', {});
export const setProfile = p => kvSet('profile', p);
export const getOverrides = () => kvGet('overrides', {});
export const setOverrides = o => kvSet('overrides', o);
export const getPrograms = () => kvGet('programs', []);
export const setPrograms = p => kvSet('programs', p);

export async function getDay(k) {
  return (await get('days', k)) || { id: k, creatine: 0, water: 0 };
}
export const saveDay = d => put('days', d);

export async function mealsOf(k) {
  return (await all('meals')).filter(m => m.day === k).sort((a, b) => a.t - b.t);
}

export async function sessionsOf(k) {
  return (await all('sessions')).filter(s => s.day === k);
}

export async function trainingMinutes(k) {
  return (await sessionsOf(k)).reduce((n, s) => n + (s.minutes || 0), 0);
}

export async function totalsOf(k) {
  return sumNutrients(await mealsOf(k));
}

export async function targetsFor(k) {
  const [p, o, min, d] = await Promise.all([getProfile(), getOverrides(), trainingMinutes(k), getDay(k)]);
  return targets(p, o, min, Number.isFinite(d.sante?.actif) && (d.sante.pas > 0 || d.sante.actif > 0) ? d.sante.actif : null);
}

// kcal des jours précédents (ignore les jours sans aucun repas noté)
export async function recentDays(k, n = 3) {
  const meals = await all('meals');
  const out = [];
  for (let i = n; i >= 1; i--) {
    const d = addDays(k, -i);
    const items = meals.filter(m => m.day === d);
    if (items.length) out.push({ day: d, kcal: sumNutrients(items).kcal });
  }
  return out;
}
