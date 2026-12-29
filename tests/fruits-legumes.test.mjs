import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchFoods } from '../js/data.js';
import { foodPortions } from '../js/calc.js';

const foods = JSON.parse(readFileSync(new URL('../data/foods.json', import.meta.url)));
const names = (q, n = 1000) => searchFoods(foods, q, n).map(f => f.nom);
const f = n => foods.find(x => x.nom === n);
const first = n => foodPortions(f(n))[0];

test('le fruit ou légume simple arrive en tête', () => {
  assert.equal(names('banane')[0], 'Banane, chair sans peau, crue');
  assert.ok(names('pomme').slice(0, 2).some(n => n.startsWith('Pomme, chair')), names('pomme').slice(0, 3).join(' / '));
  assert.ok(names('carotte').slice(0, 2).includes('Carotte, crue'));
  assert.ok(names('brocoli').slice(0, 3).some(n => /^Brocoli, (cuit|bouilli)/.test(n)), names('brocoli').slice(0, 3).join(' / '));
  assert.ok(names('fraise')[0].startsWith('Fraise, crue'));
});

test('« fruit » et « légume » trouvent les familles', () => {
  const fr = names('fruit');
  for (const n of ['Banane, chair sans peau, crue', 'Kiwi, chair sans peau, avec pépins, cru', 'Fraise, crue', 'Pastèque, chair sans peau, sans pépins, crue']) assert.ok(fr.includes(n), n);
  assert.ok(!fr.includes('Carotte, crue'));
  const lg = names('legume');
  for (const n of ['Carotte, crue', 'Courgette, chair et peau, cuite', 'Haricot vert, cuit', 'Épinard, cuit']) assert.ok(lg.includes(n), n);
  assert.ok(names('legume sec').includes('Lentille verte, sèche'));
  assert.ok(names('patate').some(n => n.startsWith('Pomme de terre')));
  assert.ok(names('edamame').length > 0);
});

test('portions', () => {
  assert.deepEqual(first('Banane, chair sans peau, crue'), [120, '1 banane']);
  assert.deepEqual(first('Fraise, crue'), [125, '1 barquette']);
  assert.deepEqual(first('Carotte, crue'), [80, '1 carotte']);
  assert.deepEqual(first('Tomate sans précision, crue (aliment moyen)'), [120, '1 tomate']);
  assert.ok(names('tomate').slice(0, 2).includes('Tomate sans précision, crue (aliment moyen)'));
  assert.deepEqual(first('Haricot vert, cuit'), [150, '1 portion']);
  assert.deepEqual(first('Lentille verte, sèche'), [60, '1 portion (sec)']);
  assert.deepEqual(first('Raisin sec'), [30, '1 poignée']);
  assert.deepEqual(first('Pomme, chair et peau, crue'), [150, '1 pomme']);
  assert.deepEqual(first('Ail, cru'), [5, '1 gousse']);
});
