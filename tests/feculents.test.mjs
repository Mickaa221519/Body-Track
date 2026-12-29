import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchFoods } from '../js/data.js';
import { foodPortions } from '../js/calc.js';

const foods = JSON.parse(readFileSync(new URL('../data/foods.json', import.meta.url)));
const names = (q, n = 1000) => searchFoods(foods, q, n).map(f => f.nom);
const f = n => foods.find(x => x.nom === n);
const first = n => foodPortions(f(n))[0];

test('riz, pâtes, semoule : la version simple en tête (crue puis cuite)', () => {
  assert.deepEqual(names('riz').slice(0, 2), ['Riz blanc, cru', 'Riz blanc, cuit, sans sel ajouté']);
  assert.deepEqual(names('pates').slice(0, 2), ['Pâtes sèches, standard, crues', 'Pâtes sèches, standard, cuites, sans sel ajouté']);
  assert.ok(names('semoule').slice(0, 2).includes('Semoule ou graine de couscous, cuite, sans sel ajouté'));
  assert.ok(names('couscous').slice(0, 3).includes('Semoule ou graine de couscous, cuite, sans sel ajouté'));
});

test('noms courants : spaghetti, penne, basmati, corn flakes…', () => {
  assert.ok(names('spaghetti').includes('Pâtes sèches, standard, cuites, sans sel ajouté'));
  assert.ok(names('penne').includes('Pâtes sèches, standard, crues'));
  assert.ok(names('basmati').includes('Riz basmati, cuit, sans sel ajouté'));
  assert.ok(names('corn flakes').some(n => n.startsWith('Pétales de maïs nature')));
  assert.ok(names('chocapic').some(n => n.startsWith('Pétales de céréales au chocolat')));
  assert.ok(names('cereales').some(n => n.startsWith('Muesli')));
  assert.ok(names('feculent').includes('Riz blanc, cuit, sans sel ajouté'));
  assert.ok(names('udon').length > 0);
});

test('portions : sec ou cuit', () => {
  assert.deepEqual(first('Pâtes sèches, standard, crues'), [80, '1 portion (sec)']);
  assert.deepEqual(first('Pâtes sèches, standard, cuites, sans sel ajouté'), [200, '1 assiette']);
  assert.deepEqual(first('Riz blanc, cru'), [70, '1 portion (sec)']);
  assert.deepEqual(first('Riz blanc, cuit, sans sel ajouté'), [180, '1 portion']);
  assert.deepEqual(first('Céréales pour petit déjeuner (aliment moyen)'), [40, '1 bol']);
  assert.deepEqual(first('Barre céréalière au chocolat'), [25, '1 barre']);
  assert.deepEqual(first("Flocons d'avoine"), [40, '1 portion']);
});
