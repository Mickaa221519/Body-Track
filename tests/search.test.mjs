import test from 'node:test';
import assert from 'node:assert/strict';
import { norm, searchFoods, filterExercises } from '../js/data.js';

const foods = [
  { id: 1, nom: 'Riz blanc, cuit' }, { id: 2, nom: 'Œuf, dur' }, { id: 3, nom: 'Œuf, cru' },
  { id: 4, nom: 'Pain de mie' }, { id: 5, nom: 'Gâteau au riz' },
];
test('norm', () => { assert.equal(norm('Œuf'), 'oeuf'); assert.equal(norm('Gâteau  É'), 'gateau e'); });
test('accents et majuscules', () => assert.deepEqual(searchFoods(foods, 'oeuf dur').map(f => f.id), [2]));
test('commence par le mot en tête', () => assert.deepEqual(searchFoods(foods, 'riz').map(f => f.id), [1, 5]));
test('requête vide', () => assert.deepEqual(searchFoods(foods, '  '), []));
test('filtre exercices', () => {
  const ex = [
    { id: 'a', nom: 'Développé couché', equip: 'barre', muscles: ['pectoraux'], muscles2: ['triceps'] },
    { id: 'b', nom: 'Curl haltères', equip: 'haltères', muscles: ['biceps'], muscles2: [] },
  ];
  assert.deepEqual(filterExercises(ex, { equip: 'barre' }).map(e => e.id), ['a']);
  assert.deepEqual(filterExercises(ex, { muscle: 'triceps' }).map(e => e.id), ['a']);
  assert.deepEqual(filterExercises(ex, { q: 'developpe' }).map(e => e.id), ['a']);
  assert.equal(filterExercises(ex, {}).length, 2);
});
