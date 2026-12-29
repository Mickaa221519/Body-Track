import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchFoods } from '../js/data.js';
import { foodPortions, foodUnit } from '../js/calc.js';

const foods = JSON.parse(readFileSync(new URL('../data/foods.json', import.meta.url)));
const names = (q, n = 1000) => searchFoods(foods, q, n).map(f => f.nom);
const f = n => foods.find(x => x.nom === n);
const first = n => foodPortions(f(n))[0];

test('la version simple en tête', () => {
  assert.equal(names('whey')[0], 'Protéine en poudre (whey)');
  assert.equal(names('proteine')[0], 'Protéine en poudre (whey)');
  assert.equal(names('shaker')[0], 'Shaker whey avec eau');
  assert.equal(names('creatine')[0], 'Créatine monohydrate (poudre)');
  assert.equal(names('gainer')[0], 'Gainer (poudre prise de masse)');
});

test('compléments trouvables', () => {
  for (const [q, n] of [['isolate', 'Whey isolate'], ['caseine', 'Caséine'], ['vegan', 'Protéine végétale'], ['bcaa', 'BCAA'],
    ['eaa', 'Acides aminés essentiels'], ['maltodextrine', 'Maltodextrine'], ['gel', 'Gel énergétique'], ['pre workout', 'Pré-workout'],
    ['electrolytes', 'Boisson électrolytes'], ['collagene', 'Collagène'], ['glutamine', 'Glutamine'], ['omega 3', 'Oméga-3'],
    ['recuperation', 'Boisson de récupération'], ['complement', 'Créatine'], ['sport', 'Barre énergétique'], ['hipro', 'Yaourt protéiné'],
    ['shaker lait', 'Shaker whey avec lait'], ['pancake proteine', 'Pancakes protéinés'], ['barre proteinee', 'Barre protéinée'],
    ['isotonique', 'Boisson isotonique'], ['boisson proteinee', 'Boisson protéinée prête à boire']])
    assert.ok(names(q).some(x => x.startsWith(n)), `${q} → ${n}`);
});

test('portions et unités', () => {
  assert.deepEqual(first('Protéine en poudre (whey)'), [30, '1 dose 30 g']);
  assert.deepEqual(first('Shaker whey avec eau'), [280, '1 shaker (30 g + 25 cl)']);
  assert.equal(foodUnit(f('Shaker whey avec lait demi-écrémé')), 'ml');
  assert.deepEqual(first('Créatine monohydrate (poudre)'), [5, '1 dose 5 g']);
  assert.equal(f('Créatine monohydrate (poudre)').kcal, 0);
  assert.deepEqual(first('Gel énergétique'), [35, '1 gel']);
  assert.deepEqual(first('Maltodextrine (poudre)'), [30, '1 dose 30 g']);
  assert.deepEqual(first('BCAA (poudre)'), [5, '1 dose 5 g']);
});
