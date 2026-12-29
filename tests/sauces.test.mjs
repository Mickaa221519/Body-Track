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
  assert.equal(names('mayonnaise')[0], 'Mayonnaise (70% MG min.), préemballée');
  assert.equal(names('mayo')[0], 'Mayonnaise (70% MG min.), préemballée');
  assert.equal(names('ketchup')[0], 'Ketchup, préemballé');
  assert.equal(names('moutarde')[0], 'Moutarde');
  assert.equal(names('vinaigrette')[0], "Sauce vinaigrette (50 à 75% d'huile), préemballée");
  assert.equal(names('sauce tomate')[0], 'Sauce tomate nature (cuisinée)');
  assert.equal(names('huile')[0], 'Huile végétale (aliment moyen)');
  assert.equal(names("huile d'olive")[0], "Huile d'olive vierge extra");
  assert.equal(names('beurre')[0], 'Beurre à 80% MG, demi-sel');
  assert.ok(names('sauce soja').slice(0, 2).includes('Sauce soja, préemballée'));
});

test('noms courants et familles', () => {
  for (const [q, n] of [['creme fraiche', 'Crème 30% MG, épaisse'], ['bolognaise', 'Sauce tomate à la viande'], ['sauce blanche', 'Sauce kebab'],
    ['samourai', 'Sauce samouraï'], ['bbq', 'Sauce barbecue'], ['tabasco', 'Sauce piquante'], ['sriracha', 'Sauce piquante'],
    ['sweet chili', 'Sauce sweet chili'], ['pesto', 'Sauce pesto'], ['sel', 'Sel blanc'], ['poivre', 'Poivre noir'], ['sucre', 'Sucre blanc'],
    ['miel', 'Miel'], ['confiture', 'Confiture'], ['condiment', 'Cornichon'], ['sauce', 'Mayonnaise'], ['epice', 'Curry, poudre'],
    ['bouillon', 'Bouillon de volaille'], ['wasabi', 'Wasabi'], ['cornichon', 'Cornichon']])
    assert.ok(names(q).some(x => x.startsWith(n)), `${q} → ${n}`);
});

test('portions en cuillères, vinaigre en ml', () => {
  assert.deepEqual(first('Mayonnaise (70% MG min.), préemballée'), [15, '1 c. à soupe']);
  assert.deepEqual(first('Ketchup, préemballé'), [15, '1 c. à soupe']);
  assert.deepEqual(first('Moutarde'), [5, '1 c. à café']);
  assert.deepEqual(first('Sauce soja, préemballée'), [15, '1 c. à soupe']);
  assert.deepEqual(first('Sauce béarnaise, préemballée'), [30, '1 portion (2 c. à soupe)']);
  assert.deepEqual(first('Sauce tomate nature (cuisinée)'), [100, '1 portion pour pâtes']);
  assert.deepEqual(first('Vinaigre balsamique'), [15, '1 c. à soupe']);
  assert.deepEqual(first('Curry, poudre'), [2, '1 pincée / c. à café rase']);
  assert.deepEqual(foodPortions(foods.find(x => x.nom.startsWith('Sel blanc')))[0], [1, '1 pincée']);
  assert.deepEqual(first('Crème 30% MG, épaisse, rayon frais'), [15, '1 c. à soupe']);
  assert.deepEqual(first('Bouillon de volaille, déshydraté'), [10, '1 cube']);
  assert.equal(foodUnit(f('Vinaigre balsamique')), 'ml');
});
