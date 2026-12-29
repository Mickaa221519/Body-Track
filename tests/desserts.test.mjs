import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchFoods } from '../js/data.js';
import { foodPortions, foodUnit } from '../js/calc.js';

const foods = JSON.parse(readFileSync(new URL('../data/foods.json', import.meta.url)));
const names = (q, n = 400) => searchFoods(foods, q, n).map(f => f.nom);
const f = n => foods.find(x => x.nom === n);

test('« yaourt » trouve les yaourts, laits fermentés, skyr, yaourts végétaux', () => {
  const y = names('yaourt');
  for (const n of ['Yaourt ou lait fermenté, nature', 'Yaourt à la grecque nature', 'Lait fermenté type yaourt au bifidus, nature', 'Skyr nature (yaourt islandais)',
    'Kéfir de lait', 'Spécialité laitière riche en protéines, nature']) assert.ok(y.includes(n), n);
  assert.ok(y.some(n => n.startsWith('Dessert au soja')), 'yaourt végétal');
  assert.ok(names('yaourt nature').includes('Yaourt ou lait fermenté, nature, 0% MG'));
});

test('« dessert lacté » et noms courants', () => {
  const d = names('dessert lacte');
  for (const n of ['Crème dessert au chocolat, rayon frais', 'Liégeois ou viennois (chocolat, café, caramel ou vanille), rayon frais',
    'Riz au lait vanille, cannelle ou nature, rayon frais', 'Mousse au chocolat (base laitière), rayon frais', 'Panna cotta, avec préparations de fruits ou caramel, rayon frais',
    'Crème brûlée, rayon frais', 'Ile flottante, rayon frais']) assert.ok(d.includes(n), n);
  assert.ok(names('danette').includes('Crème dessert au chocolat, rayon frais'));
  assert.ok(names('actimel').length > 0);
  assert.ok(names('activia').length > 0);
  assert.ok(names('hipro').includes('Spécialité laitière riche en protéines, nature'));
  assert.ok(names('glace').some(n => n.startsWith('Glace ou crème glacée')));
  assert.ok(names('magnum').some(n => n.includes('bâtonnet')));
});

test('portions : pot de yaourt, petite bouteille, boule de glace', () => {
  assert.deepEqual(foodPortions(f('Yaourt ou lait fermenté, nature'))[0], [125, '1 pot']);
  assert.deepEqual(foodPortions(f('Yaourt à la grecque nature'))[0], [150, '1 pot']);
  assert.deepEqual(foodPortions(f('Crème dessert au chocolat, rayon frais'))[0], [125, '1 pot']);
  assert.deepEqual(foodPortions(f('Mousse au chocolat (base laitière), rayon frais'))[0], [60, '1 pot']);
  assert.deepEqual(foodPortions(f('Glace ou crème glacée, en bac'))[0], [60, '1 boule']);
  assert.deepEqual(foodPortions(f('Skyr nature (yaourt islandais)'))[0], [150, '1 pot']);
  const casei = f('Lait fermenté à boire, nature, sucré, au L Casei');
  assert.equal(foodUnit(casei), 'ml');
  assert.deepEqual(foodPortions(casei)[0], [100, '1 petite bouteille 10 cl']);
});
