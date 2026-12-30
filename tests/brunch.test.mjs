import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchFoods } from '../js/data.js';
import { foodPortions } from '../js/calc.js';

const foods = JSON.parse(readFileSync(new URL('../data/foods.json', import.meta.url)));
const names = (q, n = 1000) => searchFoods(foods, q, n).map(f => f.nom);
const first = n => foodPortions(foods.find(x => x.nom === n))[0];

test('la version simple en tête', () => {
  assert.equal(names('oeuf')[0], 'Oeuf dur');
  assert.equal(names('oeufs')[0], 'Oeuf dur');
  assert.equal(names('omelette')[0], 'Omelette nature, faite maison');
  assert.equal(names('pancake')[0], 'Pancake nature (fait maison)');
  assert.equal(names('crepe')[0], 'Crêpe, nature, préemballée, rayon frais');
  assert.equal(names('oeufs brouilles')[0], 'Oeuf brouillé, avec matière grasse');
});

test('petit-déjeuner et brunch trouvables', () => {
  for (const [q, n] of [['avocado toast', 'Avocado toast'], ['tartine avocat', 'Avocado toast'], ['benedict', 'Œufs Bénédicte'],
    ['french toast', 'Pain perdu'], ['english breakfast', 'English breakfast'], ['hash brown', 'Hash brown'], ['shakshuka', 'Shakshuka'],
    ['chia', 'Chia pudding'], ['tartine confiture', 'Tartine beurre et confiture'], ['tartine nutella', 'Tartine de pâte à tartiner'],
    ['bowl', 'Bowl fromage blanc'], ['granola', 'Bowl yaourt, granola'], ['smoothie bowl', 'Smoothie bowl'], ['bacon', 'Bacon grillé'],
    ['brunch', 'Avocado toast'], ['petit dejeuner', 'Tartine beurre et confiture'], ['petit dej', 'Croissant'], ['brunch', 'Pancakes au sirop'],
    ['bagel', 'Bagel œuf bacon'], ['petit dejeuner', "Jus d'orange, frais"], ['brunch', 'Oeuf brouillé'], ['petit dejeuner', 'Muesli'],
    ['eggs', 'Oeuf brouillé']])
    assert.ok(names(q).some(x => x.startsWith(n)), `${q} → ${n}`);
});

test('portions', () => {
  assert.deepEqual(first('Oeuf cru'), [50, '1 œuf']);
  assert.deepEqual(first("Oeuf, blanc (blanc d'oeuf), cru"), [30, "1 blanc d'œuf"]);
  assert.deepEqual(first("Oeuf, jaune (jaune d'oeuf), cru"), [18, "1 jaune d'œuf"]);
  assert.deepEqual(first('Pain perdu'), [80, '1 tranche']);
  assert.deepEqual(first('Oeufs de saumon du Pacifique, semi-conserve'), [15, '1 c. à soupe']);
  assert.deepEqual(first('Avocado toast (pain grillé, avocat)'), [150, '1 tartine']);
  assert.deepEqual(first('English breakfast (œufs, bacon, saucisse, haricots, champignons, toast)'), [500, '1 assiette']);
});

test('crêpe faite maison', () => {
  for (const q of ['crepe maison', 'crêpe fait maison', 'crepes maison']) assert.equal(names(q)[0], 'Crêpe nature faite maison', q);
  assert.ok(names('crepe').slice(0, 5).includes('Crêpe nature faite maison'));
  assert.deepEqual(first('Crêpe nature faite maison'), [60, '1 crêpe']);
});
