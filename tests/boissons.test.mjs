import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchFoods } from '../js/data.js';
import { foodUnit, foodPortions } from '../js/calc.js';

const foods = JSON.parse(readFileSync(new URL('../data/foods.json', import.meta.url)));
const names = q => searchFoods(foods, q, 40).map(f => f.nom);

test('recherche par mot courant : soda, coca, baguette, whey, mojito', () => {
  assert.ok(names('soda').some(n => n.startsWith('Cola, sucré')));
  assert.ok(names('coca').includes('Soda cola, sucré'));
  assert.ok(names('coca zero').includes('Soda cola zéro ou light (sans sucres)'));
  assert.ok(names('baguette').includes('Baguette tradition'));
  assert.ok(names('tradi').includes('Baguette tradition'));
  assert.ok(names('whey').includes('Protéine en poudre (whey)'));
  assert.ok(names('mojito').includes('Mojito'));
  assert.ok(names('pinte').some(n => n.startsWith('Bière')));
  assert.ok(names('red bull').some(n => n.startsWith('Boisson énergisante')));
});

test('le nom passe avant les mots-clés dans le classement', () => {
  assert.ok(names('baguette').slice(0, 4).every(n => n.startsWith('Baguette')));
  assert.ok(names('coca').slice(0, 3).includes('Soda cola, sucré'));
  assert.ok(names('cola').indexOf('Cola, sucré') < names('cola').indexOf('Soda cola, sucré'));
});

test('boissons en ml, aliments en g', () => {
  const f = n => foods.find(x => x.nom === n);
  assert.equal(foodUnit(f('Mojito')), 'ml');
  assert.equal(foodUnit(f('Vin rouge')), 'ml');
  assert.equal(foodUnit(f('Cola, sucré')), 'ml');
  assert.equal(foodUnit(f('Café, poudre soluble')), 'g');
  assert.equal(foodUnit(f('Baguette tradition')), 'g');
  assert.equal(foodUnit({ nom: 'x', u: 'ml' }), 'ml');
  assert.equal(foodUnit({ nom: 'x' }), 'g');
});

test('portions usuelles, puis 100 g ou 100 ml', () => {
  const f = n => foods.find(x => x.nom === n);
  assert.deepEqual(foodPortions(f('Baguette tradition')).map(p => p[1]), ['1 baguette', '1/2 baguette', '1/4 baguette', '1 morceau', '100 g']);
  assert.deepEqual(foodPortions(f('Cola, sucré'))[0], [330, '1 canette 33 cl']);
  assert.deepEqual(foodPortions(f('Vin rouge'))[0], [125, '1 verre 12,5 cl']);
  assert.deepEqual(foodPortions(f('Vin rouge')).at(-1), [100, '100 ml']);
  assert.deepEqual(foodPortions(f('Bière blanche')).map(p => p[1]), ['1 demi 25 cl', '1 bouteille 33 cl', '1 pinte 50 cl', '100 ml']);
  assert.deepEqual(foodPortions({ nom: 'Truc' }), [[100, '100 g']]);
});

test('toutes les entrées ajoutées ont des valeurs plausibles', () => {
  for (const f of foods.filter(x => x.id >= 900001)) {
    assert.ok(f.kcal >= 0 && f.kcal <= 900, f.nom);
    assert.ok(f.p >= 0 && f.g >= 0 && f.l >= 0, f.nom);
    // l'énergie annoncée ne peut pas être plus basse que celle des macros (hors alcool qui l'augmente)
    assert.ok(f.kcal + 15 >= 4 * f.p + 4 * f.g + 9 * f.l - 0.12 * (4 * f.p + 4 * f.g + 9 * f.l), `${f.nom} : ${f.kcal} kcal`);
  }
});
