import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchFoods } from '../js/data.js';
import { foodPortions } from '../js/calc.js';

const foods = JSON.parse(readFileSync(new URL('../data/foods.json', import.meta.url)));
const names = (q, n = 400) => searchFoods(foods, q, n).map(f => f.nom);
const f = n => foods.find(x => x.nom === n);

test('« fromage » trouve tous les fromages, même sans le mot dans leur nom', () => {
  const all = names('fromage');
  for (const n of ['Comté', 'Emmental ou emmenthal', 'Camembert au lait pasteurisé', 'Roquefort (fromage de brebis)', 'Mozzarella au lait de vache',
    'Parmesan', 'Reblochon', 'Raclette (fromage)', 'Cottage cheese', 'Halloumi']) assert.ok(all.includes(n), n);
  assert.ok(all.length >= 200, `${all.length} fromages`);
  assert.ok(!all.includes('Lait demi-écrémé (aliment moyen)'));
});

test('fromage nature, par famille et par nom courant', () => {
  assert.ok(names('fromage nature').includes('Fromage blanc, nature, 0% MG'));
  assert.ok(names('fromage nature').some(n => n.startsWith('Fromage frais ou spécialité fromagère non affinée, nature')));
  assert.ok(names('fromage chevre').includes('Fromage de chèvre bûche'));
  assert.ok(names('pate dure').includes('Comté'));
  assert.ok(names('fromage bleu').includes('Roquefort (fromage de brebis)'));
  assert.ok(names('vache qui rit').some(n => n.startsWith('Fromage fondu en portion (triangle)')));
  assert.ok(names('babybel').length > 0);
  assert.ok(names('boursin').length > 0);
  assert.ok(names('leerdammer').length > 0);
  assert.ok(names('philadelphia').includes('Fromage à tartiner type cream cheese, nature'));
});

test('fromages qui manquaient faute de calories : retrouvés (calories recalculées)', () => {
  const r = f('Ricotta');
  assert.ok(r && r.kcal > 120 && r.kcal < 170, `Ricotta ${r?.kcal}`);
  assert.ok(f('Fromage type feta, au lait de brebis 100%'));
});

test('portions de fromage', () => {
  assert.deepEqual(foodPortions(f('Comté'))[0], [30, '1 portion']);
  assert.deepEqual(foodPortions(f('Mozzarella au lait de vache'))[0], [125, '1 boule']);
  assert.equal(foodPortions(f('Fromage fondu en portion (triangle), non enrichi'))[0][1], '1 portion (triangle)');
  assert.equal(foodPortions(f('Camembert au lait pasteurisé'))[0][1], '1 part (1/8)');
  assert.equal(foodPortions(f('Fromage blanc, nature, 0% MG'))[0][1], '1 portion');
});
