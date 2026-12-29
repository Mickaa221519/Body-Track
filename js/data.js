// Recherche dans les aliments et les exercices + chargement des données.

export const norm = s => String(s).toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();

const cache = new WeakMap();
// Clé de recherche : le nom + les mots-clés courants (`a` : « soda », « coca », « baguette »…).
const key = o => { let k = cache.get(o); if (k === undefined) { k = norm(o.a ? `${o.nom} ${o.a}` : o.nom); cache.set(o, k); } return k; };

export function searchFoods(foods, q, n = 30) {
  const words = norm(q).split(' ').filter(Boolean);
  if (!words.length) return [];
  const hits = foods.filter(f => { const k = key(f); return words.every(w => k.includes(w)); });
  const first = words[0];
  // Le nom commence par le 1er mot, puis le nom contient tous les mots, puis trouvé par mots-clés seulement.
  const rank = f => { const n = norm(f.nom); return n.startsWith(first) ? 0 : words.every(w => n.includes(w)) ? 1 : 2; };
  return hits.map((f, i) => [rank(f), f.nom.length, i, f]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).slice(0, n).map(x => x[3]);
}

export function filterExercises(list, { q = '', equip = '', muscle = '' } = {}) {
  const words = norm(q).split(' ').filter(Boolean);
  return list.filter(e => (!equip || e.equip === equip)
    && (!muscle || e.muscles.includes(muscle) || e.muscles2.includes(muscle))
    && words.every(w => key(e).includes(w)));
}

let ex = null, fo = null;
/** Bibliothèque complète : exercices de base + ajouts (machines…) + exercices perso de l'utilisateur. */
export async function loadExercises() {
  ex ??= Promise.all([
    fetch('data/exercises.json').then(r => r.json()),
    fetch('data/exercises-extra.json').then(r => (r.ok ? r.json() : [])).catch(() => []),
  ]).then(([a, b]) => [...a, ...b]);
  const { kvGet } = await import('./store.js');
  return [...await ex, ...await kvGet('customEx', [])];
}
export const loadFoods = () => (fo ??= fetch('data/foods.json').then(r => r.json()));
