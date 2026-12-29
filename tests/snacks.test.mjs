import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchFoods } from '../js/data.js';
import { foodPortions } from '../js/calc.js';

const foods = JSON.parse(readFileSync(new URL('../data/foods.json', import.meta.url)));
const names = (q, n = 1000) => searchFoods(foods, q, n).map(f => f.nom);
const f = n => foods.find(x => x.nom === n);
const first = n => foodPortions(f(n))[0];

test('la version simple en tête', () => {
  assert.equal(names('chocolat')[0], 'Chocolat, tablette (aliment moyen)');
  assert.ok(names('chocolat noir').slice(0, 3).some(n => n.startsWith('Chocolat noir 70')));
  assert.ok(names('biscuit')[0].startsWith('Biscuit sec, sans précision'));
  assert.ok(names('chips')[0].startsWith('Chips de pommes de terre'));
  assert.ok(names('bonbon').slice(0, 3).includes('Bonbon gélifié'));
});

test('noms courants et familles', () => {
  for (const [q, n] of [['petit lu', 'Biscuit sec petit beurre'], ['prince', 'Goûter sec fourré ("sandwiché") parfum chocolat'],
    ['oreo', 'Biscuit au chocolat fourré ("sandwiché")'], ['nutella', 'Pâte à tartiner chocolat et noisette'],
    ['kinder', 'Barre ou confiserie chocolatée au lait'], ['m&m', 'Cacahuète enrobée de chocolat dragéifiée'],
    ['haribo', 'Bonbon gélifié'], ['popcorn', 'Pop-corn'], ['tuc', 'Biscuit ou cracker apéritif'], ['doritos', 'Chips de maïs'],
    ['snickers', 'Barre chocolatée non biscuitée'], ['twix', 'Barre chocolatée biscuitée'], ['ferrero', 'Rocher chocolat fourré praliné'],
    ['bounty', 'Barre à la noix de coco'], ['snack', 'Chips de pommes de terre'], ['gateau', 'Gâteau'], ['bretzel', 'Biscuit ou cracker apéritif, mini bretzel']])
    assert.ok(names(q).some(x => x.startsWith(n)), `${q} → ${n}`);
  assert.ok(names('barre proteinee').length > 0);
});

test('portions', () => {
  assert.deepEqual(first('Chocolat, tablette (aliment moyen)'), [10, '1 carré']);
  assert.deepEqual(first('Biscuit sec petit beurre'), [8, '1 biscuit']);
  assert.deepEqual(first('Biscuit sec, sans précision'), [10, '1 biscuit']);
  assert.deepEqual(first('Barre chocolatée non biscuitée enrobée'), [50, '1 barre']);
  assert.deepEqual(first('Bonbon gélifié'), [5, '1 bonbon']);
  assert.deepEqual(first('Pâte à tartiner chocolat et noisette'), [15, '1 c. à soupe']);
  assert.deepEqual(first('Cookie au chocolat, préemballé'), [20, '1 cookie de paquet']);
  assert.deepEqual(first('Madeleine ordinaire, préemballée'), [25, '1 madeleine']);
  assert.deepEqual(first("Pop-corn ou maïs éclaté, à l'huile, salé"), [30, '1 petit sachet']);
  assert.ok(foodPortions(foods.find(x => x.nom.startsWith('Chips de pommes de terre')))[0][0] === 30);
});
