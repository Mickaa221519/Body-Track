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
  assert.equal(names('burger')[0], 'Hamburger, de restauration rapide');
  assert.equal(names('pizza')[0], 'Pizza au fromage ou pizza margherita, préemballée');
  assert.equal(names('frites')[0], 'Frites de pommes de terre, surgelées, cuites en friteuse');
  assert.equal(names('kebab')[0], 'Sandwich grec ou kebab, baguette, crudités');
  assert.equal(names('sandwich')[0], 'Sandwich baguette, jambon beurre, vente à emporter');
  assert.equal(names('soupe')[0], 'Soupe aux légumes variés, préemballée à réchauffer');
  assert.equal(names('quiche')[0], 'Quiche lorraine, préemballée');
  assert.equal(names('lasagnes')[0].slice(0, 30), 'Lasagnes ou canellonis à la vi');
});

test('fast-food et plats préparés trouvables', () => {
  for (const [q, n] of [['fast food', 'Hamburger'], ['mcdo', 'Big burger'], ['big mac', 'Big burger'], ['whopper', 'Burger double'],
    ['fast food', 'Frites de pommes de terre'], ['plat prepare', 'Hachis parmentier'], ['plat cuisine', 'Lasagnes'],
    ['kfc', 'Bucket'], ['onion rings', 'Onion rings'], ['nachos', 'Nachos'], ['bo bun', 'Bo bun'], ['california', 'California roll'],
    ['quesadilla', 'Quesadilla'], ['mcflurry', 'Dessert glacé'], ['sundae', 'Sundae'], ['tacos', 'Tacos français'],
    ['subway', 'Sandwich sub'], ['panini', 'Sandwich panini'], ['salade cesar', 'Salade César'], ['nuggets', 'Nuggets'],
    ['gaspacho', 'Soupe froide'], ['nems', 'Nem'], ['traiteur', 'Taboulé']])
    assert.ok(names(q).some(x => x.startsWith(n)), `${q} → ${n}`);
});

test('portions', () => {
  assert.deepEqual(first('Hamburger, de restauration rapide'), [110, '1 burger']);
  assert.deepEqual(first('Frites de pommes de terre, surgelées, cuites en friteuse'), [115, '1 cornet moyen']);
  assert.deepEqual(first('Soupe aux légumes variés, préemballée à réchauffer'), [300, '1 bol']);
  assert.deepEqual(first(foods.find(x => x.nom.startsWith('Salade César')).nom), [300, '1 barquette / assiette']);
  assert.deepEqual(first(foods.find(x => x.nom.startsWith('Hachis')).nom), [350, '1 assiette']);
  assert.deepEqual(first(foods.find(x => x.nom.startsWith('Nem ou')).nom), [60, '1 nem']);
  assert.deepEqual(first(foods.find(x => x.nom.startsWith('Falafel')).nom), [25, '1 falafel']);
  assert.deepEqual(first('Moussaka, préemballée'), [350, '1 assiette']);
  assert.equal(foodUnit(f('Soupe aux légumes variés, préemballée à réchauffer')), 'g');
});
