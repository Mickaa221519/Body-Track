import test from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, targets, sumNutrients, streak, weekStreak, remarks, estimate1RM } from '../js/calc.js';

const P = { sex: 'h', age: 30, heightCm: 180, weightKg: 80, activity: 'modere', goal: 'prise' };

test('targets homme prise', () => {
  const t = targets(P);
  assert.equal(t.kcal, 3059);
  assert.equal(t.protein, 160);
  assert.equal(t.water, 2800);
  assert.equal(t.creatine, 5);
  assert.equal(t.fat, 72);
  assert.equal(t.carbs, Math.round((3059 - 160 * 4 - 72 * 9) / 4));
});
test('eau avec 60 min', () => assert.equal(targets(P, {}, 60).water, 3300));
test('targets femme', () => assert.equal(targets({ ...P, sex: 'f' }).kcal, Math.round((10*80+6.25*180-5*30-161)*1.55+300)));
test('profil incomplet -> null', () => assert.equal(targets({ heightCm: 180 }), null));
test('surcharge', () => assert.equal(targets(P, { kcal: 2500 }).kcal, 2500));
test('dayKey local', () => assert.equal(dayKey(new Date(2026, 0, 1, 23, 59)), '2026-01-01'));
test('streak', () => {
  const d = ['2026-01-01', '2026-01-02', '2026-01-03'];
  assert.equal(streak(d, '2026-01-03'), 3);
  assert.equal(streak(d, '2026-01-04'), 3);
  assert.equal(streak(d, '2026-01-05'), 0);
});
test('weekStreak', () => {
  // lundis : 2026-01-05, 01-12, 01-19
  assert.equal(weekStreak(['2026-01-06', '2026-01-14', '2026-01-19'], '2026-01-20'), 3);
  assert.equal(weekStreak(['2026-01-06', '2026-01-19'], '2026-01-20'), 1);
});
test('sumNutrients', () => {
  const s = sumNutrients([{ grams: 150, kcal100: 130, prot100: 2.7, carb100: 28, fat100: 0.3 }]);
  assert.deepEqual(s, { kcal: 195, protein: 4.1, carbs: 42, fat: 0.5 });
});
test('remarques', () => {
  const t = targets(P);
  const r = remarks({ totals: { kcal: 2900, protein: 120, carbs: 0, fat: 0 }, targets: t, hour: 20, trainedToday: false, recentDays: [], creatineTaken: false });
  assert.ok(r.some(x => x.includes('40 g de protéines')));
  assert.ok(r.some(x => x.toLowerCase().includes('créatine')));
  const low = remarks({ totals: { kcal: 2900, protein: 160, carbs: 0, fat: 0 }, targets: t, hour: 10, trainedToday: false, recentDays: [{ kcal: 2000 }, { kcal: 2100 }, { kcal: 1900 }], creatineTaken: true });
  assert.ok(low.some(x => x.includes('manges trop peu')));
  const none = remarks({ totals: { kcal: 3000, protein: 160, carbs: 0, fat: 0 }, targets: t, hour: 10, trainedToday: false, recentDays: [], creatineTaken: true });
  assert.equal(none.length, 0);
});
test('1RM', () => assert.equal(estimate1RM(100, 5), 116.7));
