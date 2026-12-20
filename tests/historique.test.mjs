import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mealHistory, historyAverages } from '../js/calc.js';

const m = (day, grams, kcal100, prot100, nom = 'x') => ({ day, grams, kcal100, prot100, carb100: 10, fat100: 5, nom });
const meals = [
  m('2026-12-20', 200, 130, 2.7, 'Riz'), m('2026-12-20', 150, 165, 31, 'Poulet'),
  m('2026-12-18', 100, 400, 10, 'Pâtes'),
  m('2026-11-01', 100, 100, 1, 'Vieux'),
];

test('mealHistory : jours avec repas, du plus récent au plus ancien, sur n jours', () => {
  const h = mealHistory(meals, '2026-12-20', 7);
  assert.deepEqual(h.map(r => r.day), ['2026-12-20', '2026-12-18']);
  assert.equal(h[0].kcal, 508);       // 260 + 247,5
  assert.equal(h[0].protein, 51.9);   // 5,4 + 46,5
  assert.equal(h[0].count, 2);
  assert.deepEqual(h[0].noms, ['Riz', 'Poulet']);
  assert.equal(mealHistory(meals, '2026-12-20', 60).length, 3);
  assert.equal(mealHistory(meals, '2026-12-20', Infinity).length, 3);
});

test('historyAverages : moyenne sur les jours notés seulement', () => {
  const h = mealHistory(meals, '2026-12-20', 7);
  assert.deepEqual(historyAverages(h), { kcal: 454, protein: 31, days: 2 });
  assert.deepEqual(historyAverages([]), { kcal: 0, protein: 0, days: 0 });
});
