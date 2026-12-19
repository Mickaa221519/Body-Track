// Recherche dans les aliments et les exercices + chargement des données.

export const norm = s => String(s).toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();

const cache = new WeakMap();
const key = o => { let k = cache.get(o); if (k === undefined) { k = norm(o.nom); cache.set(o, k); } return k; };

export function searchFoods(foods, q, n = 30) {
  const words = norm(q).split(' ').filter(Boolean);
  if (!words.length) return [];
  const hits = foods.filter(f => { const k = key(f); return words.every(w => k.includes(w)); });
  const first = words[0];
  const rank = f => (key(f).startsWith(first) ? 0 : 1);
  return hits.map((f, i) => [rank(f), key(f).length, i, f]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).slice(0, n).map(x => x[3]);
}

export function filterExercises(list, { q = '', equip = '', muscle = '' } = {}) {
  const words = norm(q).split(' ').filter(Boolean);
  return list.filter(e => (!equip || e.equip === equip)
    && (!muscle || e.muscles.includes(muscle) || e.muscles2.includes(muscle))
    && words.every(w => key(e).includes(w)));
}

let ex = null, fo = null;
export const loadExercises = () => (ex ??= fetch('data/exercises.json').then(r => r.json()));
export const loadFoods = () => (fo ??= fetch('data/foods.json').then(r => r.json()));
